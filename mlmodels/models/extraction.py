import re
import datetime
import io
import os
import shutil
import subprocess
import PyPDF2

try:
    import pytesseract
    from PIL import Image, ImageOps, ImageEnhance
    HAS_OCR = True
except ImportError:
    HAS_OCR = False

MONTH_MAP = {
    'jan': 1, 'feb': 2, 'mar': 3, 'apr': 4, 'may': 5, 'jun': 6,
    'jul': 7, 'aug': 8, 'sep': 9, 'oct': 10, 'nov': 11, 'dec': 12,
    'january': 1, 'february': 2, 'march': 3, 'april': 4, 'june': 6,
    'july': 7, 'august': 8, 'september': 9, 'october': 10, 'november': 11, 'december': 12
}

def find_tesseract_cmd():
    """Locate tesseract binary across system PATH and standard Windows install locations."""
    cmd = shutil.which("tesseract")
    if cmd:
        return cmd
    for p in [
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
        os.path.expandvars(r"%LOCALAPPDATA%\Programs\Tesseract-OCR\tesseract.exe"),
        r"C:\tools\tesseract\tesseract.exe"
    ]:
        if os.path.exists(p):
            return p
    return None

def extract_text_from_image(file_bytes: bytes) -> str:
    """
    Extracts text from image bytes with:
    1. Automatic dark-mode mobile screenshot detection and color inversion.
    2. Local pytesseract execution with auto-detected binary path.
    3. Transparent Docker fallback to talfyn-mlengine container if host lacks Tesseract.
    """
    tess_cmd = find_tesseract_cmd()

    # 1. Try local pytesseract if available
    if HAS_OCR and tess_cmd:
        try:
            pytesseract.pytesseract.tesseract_cmd = tess_cmd
            img = Image.open(io.BytesIO(file_bytes))

            # Detect dark mode (e.g. mobile screenshots with dark theme where text is white)
            gray = ImageOps.grayscale(img)
            thumb = gray.resize((50, 50))
            pixels = list(thumb.getdata()) if hasattr(thumb, 'getdata') else []
            if pixels:
                avg_brightness = sum(pixels) / len(pixels)
                if avg_brightness < 120:
                    if img.mode != 'RGB':
                        img = img.convert('RGB')
                    img = ImageOps.invert(img)

            text = pytesseract.image_to_string(img)
            if text and text.strip():
                return text
        except Exception:
            pass

    # 2. Try docker container talfyn-mlengine if running on host
    try:
        res = subprocess.run(
            ["docker", "exec", "-i", "talfyn-mlengine", "tesseract", "stdin", "stdout"],
            input=file_bytes,
            capture_output=True,
            timeout=15
        )
        if res.returncode == 0 and res.stdout.strip():
            return res.stdout.decode('utf-8', errors='ignore')
    except Exception:
        pass

    # 3. Final attempt with default pytesseract
    if HAS_OCR:
        try:
            img = Image.open(io.BytesIO(file_bytes))
            return pytesseract.image_to_string(img)
        except Exception as e:
            return f"Failed to extract text: {e}"

    return "Unsupported file format or OCR not installed."


def extract_invoice_data(file_bytes: bytes, filename: str):
    """
    Extracts real text from PDFs using PyPDF2, and images using Tesseract OCR.
    Extracts vendor, invoice number, invoice date, subtotal, tax amount, and total amount.
    Supports both traditional enterprise B2B tax invoices and payment/UPI app screenshots.
    """
    extracted_text = ""
    filename_lower = filename.lower()
    
    try:
        if filename_lower.endswith('.pdf'):
            pdf_reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
            for page in pdf_reader.pages:
                extracted_text += page.extract_text() + "\n"
        elif filename_lower.endswith(('.png', '.jpg', '.jpeg', '.webp', '.bmp', '.tiff')):
            extracted_text = extract_text_from_image(file_bytes)
        else:
            extracted_text = "Unsupported file format or OCR not installed."
    except Exception as e:
        extracted_text = f"Failed to extract text: {str(e)}"

    if not extracted_text.strip():
        extracted_text = "No text could be extracted from the document."

    # ---------------------------------------------------------------------------
    # 0. Text Normalization
    # ---------------------------------------------------------------------------
    # Replace common OCR misrecognitions of Indian Rupee symbol (e.g. '%8,850', '*8,850', '?8,850')
    normalized_text = re.sub(r'[%*?¥]\s*([\d,]+(?:\.\d{1,2})?)', r'₹\1', extracted_text)

    # ---------------------------------------------------------------------------
    # 1. Total Amount / Grand Total Extraction
    # ---------------------------------------------------------------------------
    total_amount = 0.0
    tax_amount = 0.0
    subtotal = 0.0

    # Pattern A: Dual TOTAL line (Standard GST invoice, e.g. "TOTAL: ₹58.28 ₹382.02")
    dual_total_match = re.search(r'TOTAL\s*[:\-]?\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})', normalized_text, re.IGNORECASE)
    if dual_total_match:
        val1 = float(dual_total_match.group(1).replace(',', ''))
        val2 = float(dual_total_match.group(2).replace(',', ''))
        total_amount = max(val1, val2)
        tax_amount = min(val1, val2)

    # Pattern B: Sum of individual tax lines (CGST, SGST, IGST, etc.)
    tax_line_matches = re.findall(r'(?:CGST|SGST|IGST)\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})', normalized_text, re.IGNORECASE)
    if tax_line_matches and tax_amount == 0.0:
        tax_sum = sum(float(m.replace(',', '')) for m in tax_line_matches)
        if tax_sum > 0:
            tax_amount = round(tax_sum, 2)

    # Pattern C: Explicit Tax Amount / Total Tax label
    if tax_amount == 0.0:
        explicit_tax = re.search(r'(?:Total Tax|Tax Amount|Total GST|GST Amount)\s*[:\-]?\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})', normalized_text, re.IGNORECASE)
        if explicit_tax:
            tax_amount = float(explicit_tax.group(1).replace(',', ''))

    # Pattern D: Explicit "Invoice Value" (Amazon & Indian GST standard: e.g. "Invoice Value: 382.02")
    if total_amount == 0.0:
        inv_val_match = re.search(r'Invoice Value\s*[:\-]?\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+(?:\.\d{2})?)', normalized_text, re.IGNORECASE)
        if inv_val_match:
            val = float(inv_val_match.group(1).replace(',', ''))
            if val > 0:
                total_amount = val

    # Pattern E: Standard ERP Total / Grand Total patterns
    if total_amount == 0.0:
        total_patterns = [
            r'(?:Grand Total|Total Amount After Tax|Total Amount|Invoice Total|Net Payable|Amount Payable|Total Invoice Value|Total Payable|Total Value)\s*[:\-]?\s*(?:Rs\.?|INR|₹|\$|USD)?\s*([\d,]+(?:\.\d{2})?)',
            r'(?:Total)\s*[:\-]?\s*(?:Rs\.?|INR|₹|\$|USD)?\s*([\d,]+(?:\.\d{2})?)',
        ]
        for pat in total_patterns:
            matches = re.findall(pat, normalized_text, re.IGNORECASE)
            if matches:
                candidates = [float(m.replace(',', '')) for m in matches if abs(float(m.replace(',', '')) - tax_amount) > 0.01]
                if candidates:
                    total_amount = max(candidates)
                    break

    # Pattern F: Payment Receipt / UPI Prominent Currency Amount (e.g. ₹8,850 or Rs. 8,850)
    if total_amount == 0.0:
        currency_matches = re.findall(r'(?:₹|Rs\.?|INR|\$)\s*([\d,]+(?:\.\d{1,2})?)', normalized_text, re.IGNORECASE)
        if currency_matches:
            candidates = []
            for m in currency_matches:
                val = float(m.replace(',', ''))
                # Exclude numbers that represent years or 0
                if 10.0 <= val < 100000000 and val not in [2024, 2025, 2026, 2027]:
                    candidates.append(val)
            if candidates:
                total_amount = candidates[0]

    # Pattern G: Standalone isolated amount lines in mobile receipts
    if total_amount == 0.0:
        for line in normalized_text.split('\n'):
            line_str = line.strip()
            m = re.match(r'^(?:[₹\$]|Rs\.?|INR|%)?\s*([\d]{1,3}(?:,\d{3})*(?:\.\d{1,2})?)$', line_str)
            if m:
                val = float(m.group(1).replace(',', ''))
                if val > 10.0 and val not in [2024, 2025, 2026, 2027]:
                    total_amount = val
                    break

    # ---------------------------------------------------------------------------
    # 2. Vendor / Payee Extraction
    # ---------------------------------------------------------------------------
    vendor = "Unknown Vendor"

    # Pattern A: Payment receipt "To: <PAYEE>" or "Paid to <PAYEE>"
    upi_to = re.search(r'(?:^|\n)\s*(?:[‘\'"•@\s]*To|Paid to|Payment to)\s*:\s*([^\r\n]+)', normalized_text, re.IGNORECASE)
    if upi_to:
        cand = upi_to.group(1).strip()
        cand = re.sub(r'[\.·•*\s]+\d{3,5}.*$', '', cand).strip()
        cand = re.sub(r'[\*\#]', '', cand).strip()
        if len(cand) > 2:
            vendor = cand[:80]

    # Pattern B: Payment receipt title "To <Purpose/Vendor>" e.g. "To Conference Paper publish payment"
    if vendor == "Unknown Vendor":
        title_to = re.search(r'(?:^|\n)\s*To\s+([^\r\n]+)', normalized_text, re.IGNORECASE)
        if title_to:
            cand = title_to.group(1).strip()
            cand = re.sub(r'[\*\#]', '', cand).strip()
            if len(cand) > 3 and not re.search(r'^(payment|verify|order|terms)', cand, re.IGNORECASE):
                vendor = cand[:80]

    # Pattern C: Standard invoice "Sold By"
    if vendor == "Unknown Vendor" or "conference" in vendor.lower():
        sold_by_match = re.search(r'Sold By\s*[:\-]?\s*(?:\r?\n\s*)?([^\n\r]+)', normalized_text, re.IGNORECASE)
        if sold_by_match:
            cand = sold_by_match.group(1).strip()
            cand = re.sub(r'[\*\#]', '', cand).strip()
            if len(cand) > 2 and 'amazon seller services' not in cand.lower():
                vendor = cand[:80]

    # Pattern D: Standard invoice "For <VENDOR>: ... Authorized Signatory"
    if vendor == "Unknown Vendor":
        for_match = re.search(r'(?:Page\s*\d+\s*of\s*\d+\s*)?For\s+([A-Za-z0-9\s,&]+?):?\s*(?:\r?\n\s*)?Authorized Signatory', normalized_text, re.IGNORECASE)
        if for_match:
            cand = for_match.group(1).strip()
            cand = re.sub(r'^.*?For\s+', '', cand, flags=re.IGNORECASE).strip()
            if len(cand) > 2:
                vendor = cand[:80]

    # Pattern E: Standard Billed By / Seller / Merchant (EXCLUDE "From" if followed by sender/bank)
    if vendor == "Unknown Vendor":
        alt_match = re.search(r'(?:Billed By|Seller|Vendor|Merchant|Payee|Company)\s*[:\-]?\s*(?:\r?\n\s*)?([A-Za-z0-9\s,&]+)', normalized_text, re.IGNORECASE)
        if alt_match:
            cand = alt_match.group(1).strip()
            if len(cand) > 2 and 'amazon seller services' not in cand.lower():
                vendor = cand[:80]

    # Pattern F: Top non-empty header line fallback
    if vendor == "Unknown Vendor":
        lines = [l.strip() for l in normalized_text.split('\n') if len(l.strip()) > 3]
        for l in lines[:5]:
            if not re.search(r'(tax invoice|bill of supply|original for|page \d|completed|payment|failed to extract)', l, re.IGNORECASE):
                vendor = l[:60]
                break

    # ---------------------------------------------------------------------------
    # 3. Invoice Number / Transaction ID Extraction
    # ---------------------------------------------------------------------------
    invoice_number = ""
    # Check UPI / Payment transaction ID
    upi_txn = re.search(r'(?:UPI transaction ID|Google transaction ID|Transaction ID|Txn ID|UTR|Ref No\.?|Reference No\.?)\s*[:\-]?\s*([A-Za-z0-9_\-]+)', normalized_text, re.IGNORECASE)
    if upi_txn:
        invoice_number = upi_txn.group(1).strip()
    else:
        # Check standard invoice number
        inv_num_match = re.search(r'Invoice Number\s*[:\-]?\s*([A-Za-z0-9\-_/]+)', normalized_text, re.IGNORECASE)
        if inv_num_match:
            invoice_number = inv_num_match.group(1).strip()
        else:
            alt_inv = re.search(r'(?:Invoice No\.?|Inv #|Bill No\.?)\s*[:\-]?\s*([A-Za-z0-9\-_/]+)', normalized_text, re.IGNORECASE)
            if alt_inv:
                invoice_number = alt_inv.group(1).strip()

    if not invoice_number:
        paper_id = re.search(r'(?:Paper ID|Order ID|Voucher No\.?)\s*[:\-]?\s*([A-Za-z0-9\-_/]+)', normalized_text, re.IGNORECASE)
        if paper_id:
            invoice_number = paper_id.group(1).strip()

    # ---------------------------------------------------------------------------
    # 4. Invoice Date Extraction
    # ---------------------------------------------------------------------------
    date_str = ""
    # Textual month format e.g. "15 Oct 2026", "15-Oct-2026"
    text_date = re.search(r'(\d{1,2})\s*([A-Za-z]{3,9})[,\s\-]+(\d{4})', normalized_text)
    if text_date:
        d = int(text_date.group(1))
        m_str = text_date.group(2).lower()
        y = int(text_date.group(3))
        m = MONTH_MAP.get(m_str[:3], 1)
        date_str = f"{y:04d}-{m:02d}-{d:02d}"
    else:
        month_first = re.search(r'([A-Za-z]{3,9})\s*(\d{1,2})[,\s\-]+(\d{4})', normalized_text)
        if month_first:
            m_str = month_first.group(1).lower()
            d = int(month_first.group(2))
            y = int(month_first.group(3))
            m = MONTH_MAP.get(m_str[:3], 1)
            date_str = f"{y:04d}-{m:02d}-{d:02d}"

    if not date_str:
        # Numeric date format DD/MM/YYYY or YYYY-MM-DD
        date_match = re.search(r'(?:Invoice Date|Order Date|Date|Dated)\s*[:\-]?\s*(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}[./-]\d{1,2}[./-]\d{1,2})', normalized_text, re.IGNORECASE)
        if date_match:
            raw_date = date_match.group(1).strip()
            d_parts = re.split(r'[./-]', raw_date)
            if len(d_parts) == 3:
                if len(d_parts[2]) == 4:
                    date_str = f"{d_parts[2]}-{int(d_parts[1]):02d}-{int(d_parts[0]):02d}"
                elif len(d_parts[0]) == 4:
                    date_str = f"{d_parts[0]}-{int(d_parts[1]):02d}-{int(d_parts[2]):02d}"
                else:
                    date_str = raw_date
            else:
                date_str = raw_date

    if not date_str:
        date_str = datetime.date.today().isoformat()

    # ---------------------------------------------------------------------------
    # 5. Subtotal & Grand Total Reconciliation
    # ---------------------------------------------------------------------------
    net_match = re.search(r'(?:Subtotal|Net Amount|Taxable Value|Taxable Amount|Total Taxable Value)\s*[:\-]?\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+(?:\.\d{2})?)', normalized_text, re.IGNORECASE)
    if net_match:
        subtotal = float(net_match.group(1).replace(',', ''))
    elif total_amount > 0 and tax_amount > 0 and total_amount > tax_amount:
        subtotal = round(total_amount - tax_amount, 2)
    else:
        subtotal = total_amount

    if subtotal > 0 and tax_amount > 0:
        expected_total = round(subtotal + tax_amount, 2)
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
    Runs deterministic OCR/PDF extraction pipeline first,
    then optionally uses local Ollama LLM to supplement structured field extraction.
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
        "You are a financial document data extractor for Talfyn AI. "
        "Extract structured financial information from the given text (which may be a tax invoice or a payment app screenshot). "
        "Distinguish carefully between Subtotal (net amount before tax), Tax Amount (total GST/VAT), and Grand Total. "
        "In UPI receipts, the total transfer amount is the Total Amount. Payee is indicated by 'To:' or 'Paid to'. "
        "Respond ONLY with a valid JSON object. Do not include any other text."
    )

    prompt = (
        f"Extract the following fields from this document text and return ONLY valid JSON:\n\n"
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
