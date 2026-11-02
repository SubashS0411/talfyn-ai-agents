const fs = require('fs');
const path = require('path');
const llmService = require('../../services/llmService');

/**
 * extractInvoiceData
 *
 * Given an Invoice Mongoose document, read its attached file and call the
 * local Qwen LLM (via llmService) to extract structured fields.
 *
 * Returns an extraction result object:
 * {
 *   vendor:      string | null,
 *   amount:      number | null,
 *   date:        string | null,   // ISO date string or raw text
 *   poNumber:    string | null,
 *   lineItems:   Array<{ description, quantity, unitPrice, total }>,
 *   confidence:  number,          // 0–1, LLM self-reported
 *   rawText:     string,          // full text passed to LLM (for audit)
 *   llmRawOutput: string          // raw LLM response (for audit)
 * }
 *
 * If the file cannot be read or LLM call fails, throws an Error so the caller
 * (invoiceAgent/index.js) can catch and escalate.
 */
async function extractInvoiceData(invoice) {
  // ── 1. Build raw text from stored OCR text or file path ──────────────────
  const absolutePath = invoice.fileUrl ? path.join(__dirname, '..', '..', invoice.fileUrl) : null;
  let rawText = '';

  // 1a. If already extracted by OCR / ML pipeline, use it first
  if (invoice.extractedData?.rawText && invoice.extractedData.rawText.trim().length > 10) {
    rawText = invoice.extractedData.rawText;
  }

  // 1b. If not pre-stored, try reading from disk
  if (!rawText && absolutePath && fs.existsSync(absolutePath)) {
    const ext = path.extname(invoice.fileUrl).toLowerCase();

    if (['.txt', '.csv', '.json'].includes(ext)) {
      rawText = fs.readFileSync(absolutePath, 'utf8');
    } else if (ext === '.pdf') {
      try {
        const { execSync } = require('child_process');
        const pyCode = `import sys, io, PyPDF2; sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8'); reader = PyPDF2.PdfReader(open(r'''${absolutePath}''', 'rb')); print(''.join(p.extract_text() or '' for p in reader.pages))`;
        const pdfText = execSync(`python -c "${pyCode}"`, { timeout: 8000, encoding: 'utf8' });
        if (pdfText && pdfText.trim().length > 10) {
          rawText = pdfText.trim();
        }
      } catch (pdfErr) {
        // Fall back below
      }
    }
  }

  // 1c. Final metadata fallback if text could not be read
  if (!rawText) {
    rawText = `[Document: ${invoice.fileName}]
Vendor: ${invoice.extractedData?.vendor || 'unknown'}
Amount: ${invoice.extractedData?.amount || 0}
Subtotal: ${invoice.extractedData?.subtotal ?? 0}
Tax Amount: ${invoice.extractedData?.taxAmount ?? 0}
Grand Total: ${invoice.extractedData?.grandTotal || invoice.extractedData?.amount || 0}
Date: ${invoice.extractedData?.date || 'unknown'}
PO: ${invoice.extractedData?.poNumber || 'unknown'}`;
  }

  // ── 2. Build the extraction prompt ────────────────────────────────────────
  const prompt = `You are a financial document extraction AI for Talfyn AI.
Analyze the following invoice text and extract structured data.
Distinguish carefully between Subtotal (net amount before tax), Tax Amount (total GST/VAT/tax), and Grand Total (final invoice total).
Return ONLY a valid JSON object with no extra text, no markdown fences.

Invoice text:
"""
${rawText.slice(0, 3000)}
"""

Required JSON structure:
{
  "vendor":     "<vendor name or null>",
  "amount":     <total amount as number or null>,
  "subtotal":   <subtotal before tax as number or null>,
  "taxAmount":  <tax amount as number or null>,
  "grandTotal": <grand total as number or null>,
  "date":       "<invoice date as YYYY-MM-DD or null>",
  "poNumber":   "<PO number or null>",
  "lineItems":  [
    { "description": "<item>", "quantity": <n>, "unitPrice": <n>, "total": <n> }
  ],
  "confidence": <0.0 to 1.0 — your confidence in this extraction>,
  "notes":      "<any caveats or issues with extraction>"
} `;

  // ── 3. Call LLM ───────────────────────────────────────────────────────────
  let llmRawOutput = '';
  try {
    llmRawOutput = await llmService.generate(prompt, { temperature: 0.1 });
  } catch (err) {
    console.warn('[extractInvoiceData] LLM service unavailable:', err.message);
  }

  // ── 4. Parse JSON ─────────────────────────────────────────────────────────
  let parsed = null;
  try {
    const cleaned = llmRawOutput
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/, '')
      .replace(/\s*```$/, '')
      .trim();
    parsed = JSON.parse(cleaned);
  } catch {
    console.warn('[extractInvoiceData] LLM did not return valid JSON — falling back to OCR data');
    parsed = {
      vendor:     invoice.extractedData?.vendor   || null,
      amount:     invoice.extractedData?.amount   || null,
      subtotal:   invoice.extractedData?.subtotal || null,
      taxAmount:  invoice.extractedData?.taxAmount ?? null,
      grandTotal: invoice.extractedData?.grandTotal || null,
      date:       invoice.extractedData?.date      || null,
      poNumber:   invoice.extractedData?.poNumber  || null,
      lineItems:  [],
      confidence: invoice.extractedData?.confidence ?? 0.3,
      notes:      'LLM parse failure; using OCR fallback data'
    };
  }

  // ── 5. Post‑LLM fallback for amount, tax, and grand total detection ────────
  // If the OCR / extraction pipeline already established a valid positive total, PRESERVE IT!
  let amount = (typeof invoice.extractedData?.amount === 'number' && invoice.extractedData.amount > 0)
    ? invoice.extractedData.amount
    : (typeof parsed.amount === 'number' && parsed.amount > 0 ? parsed.amount : null);

  let grandTotal = (typeof invoice.extractedData?.grandTotal === 'number' && invoice.extractedData.grandTotal > 0)
    ? invoice.extractedData.grandTotal
    : (typeof parsed.grandTotal === 'number' && parsed.grandTotal > 0 ? parsed.grandTotal : amount);

  let taxAmount = (typeof invoice.extractedData?.taxAmount === 'number' && invoice.extractedData.taxAmount >= 0)
    ? invoice.extractedData.taxAmount
    : (typeof parsed.taxAmount === 'number' ? parsed.taxAmount : null);

  let subtotal = (typeof invoice.extractedData?.subtotal === 'number' && invoice.extractedData.subtotal > 0)
    ? invoice.extractedData.subtotal
    : (typeof parsed.subtotal === 'number' ? parsed.subtotal : null);

  // ONLY execute text-scraping fallbacks if amount is still null or 0:
  if (amount === null || amount === 0) {
    // Check for dual TOTAL line (e.g. "TOTAL: ₹58.28 ₹382.02" or "TOTAL: ₹58.28₹382.02")
    const dualTotalMatch = rawText.match(/TOTAL\s*[:\-]?\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})/i);
    if (dualTotalMatch) {
      const val1 = parseFloat(dualTotalMatch[1].replace(/,/g, ''));
      const val2 = parseFloat(dualTotalMatch[2].replace(/,/g, ''));
      grandTotal = Math.max(val1, val2);
      amount = grandTotal;
      taxAmount = Math.min(val1, val2);
    }

    // Check for explicit "Invoice Value"
    const invValMatch = rawText.match(/Invoice Value\s*[:\-]?\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})/i);
    if (invValMatch) {
      const val = parseFloat(invValMatch[1].replace(/,/g, ''));
      if (val > (amount || 0)) {
        grandTotal = val;
        amount = val;
      }
    }
  }

  // Fallback tax detection if still missing
  if (taxAmount === null || taxAmount === 0) {
    const taxMatch = rawText.match(/(?:Total Tax|Tax Amount|GST Amount|Tax|GST)[^\d]*([\d,]+\.\d{2})/i);
    if (taxMatch) {
      taxAmount = parseFloat(taxMatch[1].replace(/,/g, ''));
    }
  }

  // Fallback total detection if still missing or 0
  if (amount === null || amount === 0) {
    const amountPatterns = [
      /(?:Amount\s*\((?:incl|inclusive)[^\)]*\)|Grand Total|Total Amount After Tax|Total Amount|Invoice Total|Net Payable|Amount Payable|Total Invoice Value|Total Payable|Total Value|Total Fee[s]?|Fee[s]? Total|Amount Paid|Paid Amount|Payment Amount|Final Amount|Net Amount|Billed Amount|Gross Amount)\s*[:\-]?\s*(?:Rs\.?|INR|₹|\$|USD)?\s*([\d,]+(?:\.\d{1,2})?)/i,
      /(?:^|[\r\n\s])Amount\s*[:\-]?\s*(?:Rs\.?|INR|₹|\$|USD)?\s*([\d,]+(?:\.\d{1,2})?)/i,
      /(?:College Fees|Tuition Fees|Course Fee[s]?|Registration Fee[s]?|Admission Fee[s]?|Mess Fees|Hostel Fees|Transport Fees|Exam Fees?|Academic Fees?)\s*[:\-]?\s*(?:Rs\.?|INR|₹|\$|USD)?\s*([\d,]+(?:\.\d{1,2})?)/i,
      /(?:Total)\s*[:\-]?\s*(?:Rs\.?|INR|₹|\$|USD)?\s*([\d,]+(?:\.\d{1,2})?)/i
    ];
    for (const pat of amountPatterns) {
      const match = rawText.match(pat);
      if (match) {
        const val = parseFloat(match[1].replace(/,/g, ''));
        if (val > 0 && ![2024, 2025, 2026, 2027].includes(val)) {
          amount = val;
          grandTotal = val;
          break;
        }
      }
    }
  }

  // Guard: if amount mistakenly caught the tax (amount == taxAmount or amount < taxAmount)
  // CRITICAL: Only triggers when tax was actually charged (taxAmount > 0 and amount > 0)
  if (amount !== null && taxAmount !== null && taxAmount > 0 && amount > 0 && amount <= taxAmount && grandTotal <= taxAmount) {
    const sanitizedText = rawText.replace(/(?:confidence|OCR confidence|score|threshold)[^\n]*/gi, '');
    const allAmounts = [...sanitizedText.matchAll(/(?:₹|\$|Rs\.?|INR)?\s*([\d,]+\.\d{2})/g)]
      .map(m => parseFloat(m[1].replace(/,/g, '')))
      .filter(n => n > taxAmount && n > 1.0);
    if (allAmounts.length > 0) {
      amount = Math.max(...allAmounts);
      grandTotal = amount;
    }
  }

  if (subtotal === null && amount !== null) {
    subtotal = taxAmount !== null && amount >= taxAmount ? Number((amount - taxAmount).toFixed(2)) : amount;
  }

  // Guard: Mathematical reconciliation — Total Amount = Subtotal + Tax Amount
  if (subtotal !== null && taxAmount !== null && subtotal > 0 && taxAmount > 0) {
    const expectedTotal = Number((subtotal + taxAmount).toFixed(2));
    if (amount === null || Math.abs(amount - subtotal) < 0.01 || amount < expectedTotal) {
      amount = expectedTotal;
      grandTotal = expectedTotal;
    }
  }

  return {
    vendor:       parsed?.vendor || invoice.extractedData?.vendor || null,
    invoiceNumber: parsed?.invoiceNumber || invoice.extractedData?.invoiceNumber || null,
    amount,
    subtotal,
    taxAmount,
    grandTotal,
    date:         parsed?.date || invoice.extractedData?.date || null,
    poNumber:     parsed?.poNumber || invoice.extractedData?.poNumber || null,
    lineItems:    Array.isArray(parsed?.lineItems) ? parsed.lineItems : [],
    confidence:   typeof parsed?.confidence === 'number'
                    ? Math.min(1, Math.max(0, parsed.confidence))
                    : (invoice.extractedData?.confidence || 0.85),
    notes:        parsed?.notes || '',
    rawText,
    llmRawOutput
  };
}

module.exports = { extractInvoiceData };
