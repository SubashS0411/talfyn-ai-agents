import re
import datetime
import io
import PyPDF2

try:
    import pytesseract
    from PIL import Image
    HAS_OCR = True
except:
    HAS_OCR = False

def extract_invoice_data(file_bytes: bytes, filename: str):
    """
    Extracts real text from PDFs using PyPDF2, and images using Tesseract OCR.
    Extracts vendor, invoice number, invoice date, subtotal, tax amount, and total amount.
    """
    extracted_text = ""
    filename_lower = filename.lower()
    
    try:
        if filename_lower.endswith('.pdf'):
            # Parse real PDF text
            pdf_reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
            for page in pdf_reader.pages:
                extracted_text += page.extract_text() + "\n"
        elif filename_lower.endswith(('.png', '.jpg', '.jpeg')) and HAS_OCR:
            # Parse real Image text
            image = Image.open(io.BytesIO(file_bytes))
            extracted_text = pytesseract.image_to_string(image)
        else:
            extracted_text = "Unsupported file format or OCR not installed."
    except Exception as e:
        extracted_text = f"Failed to extract text: {str(e)}"

    if not extracted_text.strip():
        extracted_text = "No text could be extracted from the document."

    # ---------------------------------------------------------------------------
    # 1. Vendor Extraction
    # ---------------------------------------------------------------------------
    vendor = "Unknown Vendor"
    # Specific patterns commonly found on retail and B2B invoices (handles optional newline)
    sold_by_match = re.search(r'Sold By\s*[:\-]?\s*(?:\r?\n\s*)?([^\n\r]+)', extracted_text, re.IGNORECASE)
    if sold_by_match:
        cand = sold_by_match.group(1).strip()
        cand = re.sub(r'[\*\#]', '', cand).strip()
        if len(cand) > 2 and 'amazon seller services' not in cand.lower():
            vendor = cand[:80]

    # Check for "For <VENDOR>: ... Authorized Signatory" pattern
    if vendor == "Unknown Vendor" or 'services pvt' in vendor.lower():
        for_match = re.search(r'(?:Page\s*\d+\s*of\s*\d+\s*)?For\s+([A-Za-z0-9\s,&]+?):?\s*(?:\r?\n\s*)?Authorized Signatory', extracted_text, re.IGNORECASE)
        if for_match:
            cand = for_match.group(1).strip()
            # Clean any leading pagination
            cand = re.sub(r'^.*?For\s+', '', cand, flags=re.IGNORECASE).strip()
            if len(cand) > 2:
                vendor = cand[:80]

    if vendor == "Unknown Vendor" or 'services pvt' in vendor.lower():
        alt_match = re.search(r'(?:Billed By|Seller|Vendor|From|Company)\s*[:\-]?\s*(?:\r?\n\s*)?([A-Za-z0-9\s,&]+)', extracted_text, re.IGNORECASE)
        if alt_match:
            cand = alt_match.group(1).strip()
            if len(cand) > 2 and 'amazon seller services' not in cand.lower():
                vendor = cand[:80]
        else:
            # Fallback: inspect lines for non-empty company header
            lines = [l.strip() for l in extracted_text.split('\n') if len(l.strip()) > 3]
            for l in lines[:5]:
                if not re.search(r'(tax invoice|bill of supply|original for|page \d)', l, re.IGNORECASE):
                    vendor = l[:60]
                    break

    # ---------------------------------------------------------------------------
    # 2. Invoice Number Extraction
    # ---------------------------------------------------------------------------
    invoice_number = ""
    inv_num_match = re.search(r'Invoice Number\s*[:\-]?\s*([A-Za-z0-9\-_/]+)', extracted_text, re.IGNORECASE)
    if inv_num_match:
        invoice_number = inv_num_match.group(1).strip()
    else:
        alt_inv = re.search(r'(?:Invoice No\.?|Inv #|Bill No\.?)\s*[:\-]?\s*([A-Za-z0-9\-_/]+)', extracted_text, re.IGNORECASE)
        if alt_inv:
            invoice_number = alt_inv.group(1).strip()

    # ---------------------------------------------------------------------------
    # 3. Invoice Date Extraction
    # ---------------------------------------------------------------------------
    date_str = ""
    date_match = re.search(r'(?:Invoice Date|Order Date|Date|Dated)\s*[:\-]?\s*(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}[./-]\d{1,2}[./-]\d{1,2})', extracted_text, re.IGNORECASE)
    if date_match:
        raw_date = date_match.group(1).strip()
        # Normalize DD.MM.YYYY or DD/MM/YYYY to YYYY-MM-DD
        d_parts = re.split(r'[./-]', raw_date)
        if len(d_parts) == 3:
            if len(d_parts[2]) == 4:  # DD.MM.YYYY
                try:
                    date_str = f"{d_parts[2]}-{int(d_parts[1]):02d}-{int(d_parts[0]):02d}"
                except:
                    date_str = raw_date
            elif len(d_parts[0]) == 4:  # YYYY.MM.DD
                date_str = f"{d_parts[0]}-{int(d_parts[1]):02d}-{int(d_parts[2]):02d}"
            else:
                date_str = raw_date
        else:
            date_str = raw_date
    else:
        date_str = datetime.date.today().isoformat()

    # ---------------------------------------------------------------------------
    # 4. Tax Amount Extraction
    # ---------------------------------------------------------------------------
    tax_amount = 0.0

    # Pattern A: Dual TOTAL line (e.g., "TOTAL: ₹58.28 ₹382.02" or "TOTAL: ₹58.28₹382.02" without spaces)
    dual_total_match = re.search(r'TOTAL\s*[:\-]?\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})', extracted_text, re.IGNORECASE)

    # Pattern B: Sum of individual tax lines (CGST, SGST, IGST, etc.)
    tax_line_matches = re.findall(r'(?:CGST|SGST|IGST)\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})', extracted_text, re.IGNORECASE)
    if tax_line_matches:
        tax_sum = sum(float(m.replace(',', '')) for m in tax_line_matches)
        if tax_sum > 0:
            tax_amount = round(tax_sum, 2)

    # Pattern C: Explicit Tax Amount / Total Tax label
    if tax_amount == 0.0:
        explicit_tax = re.search(r'(?:Total Tax|Tax Amount|Total GST|GST Amount)\s*[:\-]?\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})', extracted_text, re.IGNORECASE)
        if explicit_tax:
            tax_amount = float(explicit_tax.group(1).replace(',', ''))

    # If dual total match exists and tax_amount was not found, first value is tax
    if dual_total_match and tax_amount == 0.0:
        val1 = float(dual_total_match.group(1).replace(',', ''))
        val2 = float(dual_total_match.group(2).replace(',', ''))
        tax_amount = min(val1, val2)

    # ---------------------------------------------------------------------------
    # 5. Total Amount / Grand Total Extraction
    # ---------------------------------------------------------------------------
    total_amount = 0.0

    # Priority 1: Check explicit "Invoice Value" (Amazon & Indian GST standard: e.g. "Invoice Value: 382.02")
    inv_val_match = re.search(r'Invoice Value\s*[:\-]?\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})', extracted_text, re.IGNORECASE)
    if inv_val_match:
        val = float(inv_val_match.group(1).replace(',', ''))
        if val > 0:
            total_amount = val

    # Priority 2: Check dual total row (second/larger value is Grand Total)
    if dual_total_match:
        val1 = float(dual_total_match.group(1).replace(',', ''))
        val2 = float(dual_total_match.group(2).replace(',', ''))
        larger = max(val1, val2)
        smaller = min(val1, val2)
        if total_amount == 0.0 or total_amount == smaller:
            total_amount = larger
        if tax_amount == 0.0:
            tax_amount = smaller

    # Priority 3: Check standard Total / Grand Total patterns
    if total_amount == 0.0:
        total_patterns = [
            r'(?:Grand Total|Total Amount After Tax|Total Amount|Invoice Total|Net Payable|Amount Payable|Total Invoice Value|Total Payable|Total Value)\s*[:\-]?\s*(?:Rs\.?|INR|₹|\$|USD)?\s*([\d,]+(?:\.\d{2})?)',
            r'(?:Total)\s*[:\-]?\s*(?:Rs\.?|INR|₹|\$|USD)?\s*([\d,]+(?:\.\d{2})?)',
        ]
        for pat in total_patterns:
            matches = re.findall(pat, extracted_text, re.IGNORECASE)
            if matches:
                # Filter out numbers that match known tax amount
                candidates = [float(m.replace(',', '')) for m in matches if abs(float(m.replace(',', '')) - tax_amount) > 0.01]
                if candidates:
                    total_amount = max(candidates)
                    break

    # Priority 4: Search all currency amounts and pick largest
    if total_amount == 0.0:
        all_currency = re.findall(r'(?:₹|\$|Rs\.?|INR)\s*([\d,]+(?:\.\d{2})?)', extracted_text)
        if all_currency:
            candidates = [float(m.replace(',', '')) for m in all_currency]
            total_amount = max(candidates)

    # ---------------------------------------------------------------------------
    # 6. Subtotal (Net Amount before tax)
    # ---------------------------------------------------------------------------
    subtotal = 0.0
    net_match = re.search(r'(?:Subtotal|Net Amount|Taxable Value|Taxable Amount|Total Taxable Value)\s*[:\-]?\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+(?:\.\d{2})?)', extracted_text, re.IGNORECASE)
    if net_match:
        subtotal = float(net_match.group(1).replace(',', ''))
    elif total_amount > 0 and tax_amount > 0 and total_amount > tax_amount:
        subtotal = round(total_amount - tax_amount, 2)
    else:
        subtotal = total_amount

    # ---------------------------------------------------------------------------
    # 7. Mathematical Reconciliation (Total Amount = Subtotal + Tax Amount)
    # ---------------------------------------------------------------------------
    if subtotal > 0 and tax_amount > 0:
        expected_total = round(subtotal + tax_amount, 2)
        # If total_amount was extracted as equal to subtotal or less than expected total,
        # it mistakenly captured the pre-tax subtotal. Reconcile to Subtotal + Tax Amount.
        if abs(total_amount - subtotal) < 0.01 or total_amount < expected_total:
            total_amount = expected_total

    return {
        "vendor": vendor,
        "invoice_number": invoice_number,
        "amount": round(total_amount, 2),
        "total_amount": round(total_amount, 2),
        "tax_amount": round(tax_amount, 2),
        "subtotal": round(subtotal, 2),
        "grand_total": round(total_amount, 2),
        "date": date_str,
        "confidence": 0.95,
        "raw_text_snippet": extracted_text[:4000]
    }


# ---------------------------------------------------------------------------
# Ollama-assisted Structured Extraction (AFTER OCR — OCR is authoritative)
# ---------------------------------------------------------------------------

def extract_invoice_data_with_llm(file_bytes: bytes, filename: str) -> dict:
    """
    Runs the existing deterministic OCR/PDF extraction pipeline first,
    then optionally uses the local Ollama LLM to improve structured field
    extraction from the raw OCR text.
    """
    ocr_result = extract_invoice_data(file_bytes, filename)

    try:
        from models.ollama_client import query_ollama_json
    except ImportError:
        ocr_result["llm_extracted"] = {}
        return ocr_result

    raw_text = ocr_result.get("raw_text_snippet", "")
    if not raw_text.strip() or raw_text.startswith("No text") or raw_text.startswith("Failed"):
        ocr_result["llm_extracted"] = {}
        return ocr_result

    system_prompt = (
        "You are a document data extractor for Talfyn AI. "
        "Extract structured financial information from the given invoice text. "
        "Distinguish carefully between Subtotal (net amount before tax), Tax Amount (total GST/CGST+SGST/VAT), and Grand Total (final invoice total). "
        "Respond ONLY with a valid JSON object. Do not include any other text."
    )

    prompt = (
        f"Extract the following fields from this invoice text and return ONLY valid JSON:\n\n"
        f"Text:\n{raw_text}\n\n"
        "Required JSON schema:\n"
        '{"vendor_name": "", "invoice_number": "", "invoice_date": "", "subtotal": 0.0, "tax_amount": 0.0, "total_amount": 0.0, "currency": "INR"}'
    )

    llm_data = query_ollama_json(prompt, system_prompt, task="extraction")

    safe_llm = {}
    if isinstance(llm_data, dict):
        for key in ["vendor_name", "invoice_number", "invoice_date", "currency"]:
            val = llm_data.get(key, "")
            if isinstance(val, str):
                safe_llm[key] = val.strip()

        for num_key in ["subtotal", "tax_amount", "total_amount"]:
            val = llm_data.get(num_key)
            try:
                if val is not None:
                    safe_llm[num_key] = round(float(str(val).replace(",", "").replace("₹", "").strip()), 2)
            except (ValueError, TypeError):
                pass

    ocr_result["llm_extracted"] = safe_llm
    return ocr_result
