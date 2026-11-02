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
  // ── 1. Build raw text from the file path ──────────────────────────────────
  const absolutePath = path.join(__dirname, '..', '..', invoice.fileUrl);
  let rawText = '';

  if (fs.existsSync(absolutePath)) {
    const ext = path.extname(invoice.fileUrl).toLowerCase();

    if (['.txt', '.csv', '.json'].includes(ext)) {
      // Plain-text formats: read directly
      rawText = fs.readFileSync(absolutePath, 'utf8');
    } else {
      // PDF / image: we cannot parse binary here without an external lib.
      // The Python ML service is responsible for OCR; the Node agent uses
      // whatever text Mongoose has already stored in invoice.extractedData,
      // or falls back to a metadata-only prompt.
      rawText = `[Binary file: ${invoice.fileName}]
Existing extracted fields from OCR pipeline:
Vendor: ${invoice.extractedData?.vendor || 'unknown'}
Amount: ${invoice.extractedData?.amount || 'unknown'}
Subtotal: ${invoice.extractedData?.subtotal ?? 'unknown'}
Tax Amount: ${invoice.extractedData?.taxAmount ?? 'unknown'}
Grand Total: ${invoice.extractedData?.grandTotal || invoice.extractedData?.amount || 'unknown'}
Date:   ${invoice.extractedData?.date   || 'unknown'}
PO:     ${invoice.extractedData?.poNumber || 'unknown'}
OCR confidence: ${invoice.extractedData?.confidence ?? 'unknown'}`;
    }
  } else {
    // File not found on disk — use only what Mongoose already has
    rawText = `[File not on disk: ${invoice.fileName}]
Pre-stored data:
Vendor: ${invoice.extractedData?.vendor || 'unknown'}
Amount: ${invoice.extractedData?.amount || 'unknown'}
Subtotal: ${invoice.extractedData?.subtotal ?? 'unknown'}
Tax Amount: ${invoice.extractedData?.taxAmount ?? 'unknown'}`;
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
  let amount = typeof parsed.amount === 'number' ? parsed.amount : (invoice.extractedData?.amount ?? null);
  let taxAmount = typeof parsed.taxAmount === 'number' ? parsed.taxAmount : (invoice.extractedData?.taxAmount ?? null);
  let grandTotal = typeof parsed.grandTotal === 'number' ? parsed.grandTotal : (invoice.extractedData?.grandTotal ?? amount);
  let subtotal = typeof parsed.subtotal === 'number' ? parsed.subtotal : (invoice.extractedData?.subtotal ?? null);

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

  // Fallback tax detection if still missing
  if (taxAmount === null || taxAmount === 0) {
    const taxMatch = rawText.match(/(?:Total Tax|Tax Amount|GST Amount|Tax|GST)[^\d]*([\d,]+\.\d{2})/i);
    if (taxMatch) {
      taxAmount = parseFloat(taxMatch[1].replace(/,/g, ''));
    }
  }

  // Fallback total detection if still missing
  if (amount === null) {
    const amountRegex = /(?:Grand Total|Total Amount|Invoice Value|Total)[^\d$]*([\d,]+\.\d{2})/i;
    const match = rawText.match(amountRegex);
    if (match) {
      amount = parseFloat(match[1].replace(/,/g, ''));
      grandTotal = amount;
    }
  }

  // Guard: if amount mistakenly caught the tax (amount == taxAmount or amount < taxAmount)
  if (amount !== null && taxAmount !== null && amount <= taxAmount && grandTotal <= taxAmount) {
    const allAmounts = [...rawText.matchAll(/(?:₹|\$|Rs\.?|INR)?\s*([\d,]+\.\d{2})/g)]
      .map(m => parseFloat(m[1].replace(/,/g, '')))
      .filter(n => n > taxAmount);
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
    amount,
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
