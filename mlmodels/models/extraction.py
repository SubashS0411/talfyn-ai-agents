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


def extract_date_from_text(text: str) -> str:
    """
    Extracts invoice or payment transaction date with strict format and year bounds (1990-2099).
    Prioritizes explicit 'Invoice Date' / 'Payment Date' / 'Order Date' / 'Dated' before general textual months.
    """
    # Priority 1: Explicit Invoice or Payment Date
    inv_date = re.search(r'(?:Invoice Date|Payment Date|Receipt Date|Bill Date|Generation Date|Txn Date|Transaction Date)\s*[:\-]?\s*(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}[./-]\d{1,2}[./-]\d{1,2})', text, re.IGNORECASE)
    if inv_date:
        raw_date = inv_date.group(1).strip()
        d_parts = re.split(r'[./-]', raw_date)
        if len(d_parts) == 3:
            if len(d_parts[2]) == 4:
                y = int(d_parts[2])
                if 1990 <= y <= 2099:
                    return f"{y:04d}-{int(d_parts[1]):02d}-{int(d_parts[0]):02d}"
            elif len(d_parts[0]) == 4:
                y = int(d_parts[0])
                if 1990 <= y <= 2099:
                    return f"{y:04d}-{int(d_parts[1]):02d}-{int(d_parts[2]):02d}"

    # Priority 2: Generic Order Date / Date / Dated (avoid matching DOB / Date of Birth)
    date_matches = list(re.finditer(r'(?:^|[\r\n\s])(?:Order Date|Date|Dated)\s*[:\-]?\s*(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}[./-]\d{1,2}[./-]\d{1,2})', text, re.IGNORECASE))
    for dm in date_matches:
        start_idx = max(0, dm.start() - 15)
        prefix = text[start_idx:dm.start()].lower()
        if 'dob' in prefix or 'birth' in prefix:
            continue
        raw_date = dm.group(1).strip()
        d_parts = re.split(r'[./-]', raw_date)
        if len(d_parts) == 3:
            if len(d_parts[2]) == 4:
                y = int(d_parts[2])
                if 1990 <= y <= 2099:
                    return f"{y:04d}-{int(d_parts[1]):02d}-{int(d_parts[0]):02d}"
            elif len(d_parts[0]) == 4:
                y = int(d_parts[0])
                if 1990 <= y <= 2099:
                    return f"{y:04d}-{int(d_parts[1]):02d}-{int(d_parts[2]):02d}"

    # Priority 3: Textual month format e.g. "15 Oct 2026" or "15-Oct-2026"
    text_date = re.search(r'(\d{1,2})\s*([A-Za-z]{3,9})[,\s\-]+(\d{4})', text)
    if text_date:
        m_str = text_date.group(2).lower()
        if m_str in MONTH_MAP or m_str[:3] in MONTH_MAP:
            y = int(text_date.group(3))
            if 1990 <= y <= 2099:
                d = int(text_date.group(1))
                m = MONTH_MAP.get(m_str, MONTH_MAP.get(m_str[:3], 1))
                return f"{y:04d}-{m:02d}-{d:02d}"

    # Priority 4: Month first format e.g. "Oct 15, 2026"
    month_first = re.search(r'([A-Za-z]{3,9})\s*(\d{1,2})[,\s\-]+(\d{4})', text)
    if month_first:
        m_str = month_first.group(1).lower()
        if m_str in MONTH_MAP or m_str[:3] in MONTH_MAP:
            y = int(month_first.group(3))
            if 1990 <= y <= 2099:
                d = int(month_first.group(2))
                m = MONTH_MAP.get(m_str, MONTH_MAP.get(m_str[:3], 1))
                return f"{y:04d}-{m:02d}-{d:02d}"

    return datetime.date.today().isoformat()


def parse_page_text(text: str) -> dict:
    """
    Parses a single invoice page or receipt image text to extract:
    vendor, invoice_number, subtotal, tax_amount, and total_amount.
    """
    # Replace common OCR misrecognitions of Indian Rupee symbol (e.g. '%8,850', '*8,850', '?8,850')
    normalized_text = re.sub(r'[%*?¥]\s*([\d,]+(?:\.\d{1,2})?)', r'₹\1', text)

    total_amount = 0.0
    tax_amount = 0.0
    subtotal = 0.0

    # Pattern A: Dual TOTAL line (Standard GST invoice, e.g. "TOTAL: ₹0.70 ₹4.59" or "TOTAL: ₹28.84₹189.00")
    dual_total_match = re.search(r'TOTAL\s*[:\-]?\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})', normalized_text, re.IGNORECASE)
    if dual_total_match:
        val1 = float(dual_total_match.group(1).replace(',', ''))
        val2 = float(dual_total_match.group(2).replace(',', ''))
        total_amount = max(val1, val2)
        tax_amount = min(val1, val2)

    # Pattern B: Sum of individual tax lines (CGST, SGST, IGST, etc.)
    if tax_amount == 0.0:
        tax_line_matches = re.findall(r'(?:CGST|SGST|IGST)\s*(?:₹|Rs\.?|INR|\$)?\s*([\d,]+\.\d{2})', normalized_text, re.IGNORECASE)
        if tax_line_matches:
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

    # Pattern E: Standard ERP Total / Grand Total patterns & Payment / Receipt Amounts
    if total_amount == 0.0:
        total_patterns = [
            r'(?:Amount\s*\((?:incl|inclusive)[^\)]*\)|Grand Total|Total Amount After Tax|Total Amount|Invoice Total|Net Payable|Amount Payable|Total Invoice Value|Total Payable|Total Value|Total Fee[s]?|Fee[s]? Total|Amount Paid|Paid Amount|Payment Amount|Final Amount|Net Amount|Billed Amount|Gross Amount)\s*[:\-]?\s*(?:Rs\.?|INR|₹|\$|USD)?\s*([\d,]+(?:\.\d{1,2})?)',
            r'(?:^|[\r\n\s])Amount\s*[:\-]?\s*(?:Rs\.?|INR|₹|\$|USD)?\s*([\d,]+(?:\.\d{1,2})?)',
            r'(?:College Fees|Tuition Fees|Course Fee[s]?|Registration Fee[s]?|Admission Fee[s]?|Mess Fees|Hostel Fees|Transport Fees|Exam Fees?|Academic Fees?)\s*[:\-]?\s*(?:Rs\.?|INR|₹|\$|USD)?\s*([\d,]+(?:\.\d{1,2})?)',
            r'(?:Total)\s*[:\-]?\s*(?:Rs\.?|INR|₹|\$|USD)?\s*([\d,]+(?:\.\d{1,2})?)',
        ]
        for pat in total_patterns:
            matches = re.findall(pat, normalized_text, re.IGNORECASE)
            if matches:
                candidates = [float(m.replace(',', '')) for m in matches if abs(float(m.replace(',', '')) - tax_amount) > 0.01 and float(m.replace(',', '')) not in [2024, 2025, 2026, 2027]]
                if candidates:
                    total_amount = max(candidates)
                    break

    # Pattern F: Payment Receipt / UPI Prominent Currency Amount (e.g. ₹8,850 or Rs. 8,850)
    if total_amount == 0.0:
        currency_matches = re.findall(r'(?:₹|Rs\.?|INR|\$)\s*([\d,]+(?:\.\d{1,2})?)', normalized_text, re.IGNORECASE)
        if currency_matches:
            candidates = [float(m.replace(',', '')) for m in currency_matches if 10.0 <= float(m.replace(',', '')) < 100000000 and float(m.replace(',', '')) not in [2024, 2025, 2026, 2027]]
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

    # Vendor / Payee Extraction
    vendor = "Unknown Vendor"

    # Pattern 1: Payment receipt "To: <PAYEE>" or "Paid to <PAYEE>"
    upi_to = re.search(r'(?:^|\n)\s*(?:[‘\'"•@\s]*To|Paid to|Payment to)\s*:\s*([^\r\n]+)', normalized_text, re.IGNORECASE)
    if upi_to:
        cand = upi_to.group(1).strip()
        cand = re.sub(r'[\.·•*\s]+\d{3,5}.*$', '', cand).strip()
        cand = re.sub(r'[\*\#]', '', cand).strip()
        if len(cand) > 2:
            vendor = cand[:80]

    # Pattern 2: Payment receipt title "To <Purpose/Vendor>" e.g. "To Conference Paper publish payment"
    if vendor == "Unknown Vendor":
        title_to = re.search(r'(?:^|\n)\s*To\s+([^\r\n]+)', normalized_text, re.IGNORECASE)
        if title_to:
            cand = title_to.group(1).strip()
            cand = re.sub(r'[\*\#]', '', cand).strip()
            if len(cand) > 3 and not re.search(r'^(payment|verify|order|terms)', cand, re.IGNORECASE):
                vendor = cand[:80]

    # Pattern 3: Standard invoice "Sold By"
    if vendor == "Unknown Vendor" or "conference" in vendor.lower():
        sold_by_match = re.search(r'Sold By\s*[:\-]?\s*(?:\r?\n\s*)?([^\n\r]+)', normalized_text, re.IGNORECASE)
        if sold_by_match:
            cand = sold_by_match.group(1).strip()
            cand = re.sub(r'[\*\#]', '', cand).strip()
            if len(cand) > 2 and 'amazon seller services' not in cand.lower():
                vendor = cand[:80]
            elif len(cand) > 2:
                vendor = cand[:80]

    # Pattern 4: Standard invoice "For <VENDOR>: ... Authorized Signatory"
    if vendor == "Unknown Vendor":
        for_match = re.search(r'(?:Page\s*\d+\s*of\s*\d+\s*)?For\s+([A-Za-z0-9\s,&]+?):?\s*(?:\r?\n\s*)?Authorized Signatory', normalized_text, re.IGNORECASE)
        if for_match:
            cand = for_match.group(1).strip()
            cand = re.sub(r'^.*?For\s+', '', cand, flags=re.IGNORECASE).strip()
            if len(cand) > 2:
                vendor = cand[:80]

    # Pattern 5: Standard Billed By / Seller / Merchant
    if vendor == "Unknown Vendor":
        alt_match = re.search(r'(?:Billed By|Seller|Vendor|Merchant|Payee|Company)\s*[:\-]?\s*(?:\r?\n\s*)?([A-Za-z0-9\s,&]+)', normalized_text, re.IGNORECASE)
        if alt_match:
            cand = alt_match.group(1).strip()
            if len(cand) > 2 and 'amazon seller services' not in cand.lower():
                vendor = cand[:80]

    # Pattern 6: Top header fallback
    if vendor == "Unknown Vendor":
        lines = [l.strip() for l in normalized_text.split('\n') if len(l.strip()) > 3]
        for l in lines[:5]:
            if not re.search(r'(tax invoice|bill of supply|original for|page \d|completed|payment|failed to extract)', l, re.IGNORECASE):
                vendor = l[:60]
                break

    # Clean vendor by removing noise suffixes e.g. "Existing Student", "Customer Copy", etc.
    if vendor and vendor != "Unknown Vendor":
        vendor = re.sub(
            r'\s+(?:Existing Students?|New Students?|Student Copy|Office Copy|Customer Copy|Original Copy|Duplicate Copy|Triplicate Copy|Original for Recipient|Duplicate for Transporter)$',
            '',
            vendor,
            flags=re.IGNORECASE
        ).strip()

    # Invoice Number / Transaction ID Extraction
    invoice_number = ""
    upi_txn = re.search(r'(?:UPI transaction ID|Google transaction ID|Transaction ID|Txn ID|UTR|Ref No\.?|Reference No\.?)\s*[:\-]?\s*([A-Za-z0-9_\-]+)', normalized_text, re.IGNORECASE)
    if upi_txn:
        invoice_number = upi_txn.group(1).strip()
    else:
        # Check URN (Unique Reference Number) e.g. URN\n194949788Status or URN : 194949788
        urn_match = re.search(r'(?:^|[\r\n\s])URN[\s:\-]+([A-Za-z0-9]+?)(?=[A-Z][a-z]|\s|$|[^\w])', normalized_text, re.IGNORECASE)
        if urn_match:
            invoice_number = urn_match.group(1).strip()
        else:
            inv_num_match = re.search(r'Invoice Number\s*[:\-]?\s*([A-Za-z0-9\-_/]+)', normalized_text, re.IGNORECASE)
            if inv_num_match:
                invoice_number = inv_num_match.group(1).strip()
            else:
                alt_inv = re.search(r'(?:Invoice No\.?|Inv #|Bill No\.?|Receipt No\.?|Slip No\.?|Challan No\.?|Registration No\.?|Reg No\.?)\s*[:\-]?\s*([A-Za-z0-9\-_/]+)', normalized_text, re.IGNORECASE)
                if alt_inv:
                    invoice_number = alt_inv.group(1).strip()

    if not invoice_number:
        paper_id = re.search(r'(?:Paper ID|Order ID|Voucher No\.?)\s*[:\-]?\s*([A-Za-z0-9\-_/]+)', normalized_text, re.IGNORECASE)
        if paper_id:
            invoice_number = paper_id.group(1).strip()

    # Subtotal & Grand Total Reconciliation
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

    conf = 0.95 if (total_amount > 0 and vendor != "Unknown Vendor") else (0.75 if total_amount > 0 else 0.35)

    return {
        "vendor": vendor,
        "invoice_number": invoice_number,
        "amount": round(total_amount, 2),
        "total_amount": round(total_amount, 2),
        "tax_amount": round(tax_amount, 2),
        "subtotal": round(subtotal, 2),
        "grand_total": round(total_amount, 2),
        "date": extract_date_from_text(normalized_text),
        "confidence": conf,
        "raw_text": normalized_text
    }


def parse_multipage_pdf(file_bytes: bytes) -> dict:
    """
    Parses a PDF which may be a single multi-page invoice, or a multi-invoice bundle (such
    as an Amazon India order where separate legal invoices exist per vendor/fee).
    Aggregates subtotal, tax, and total across sub-invoices when present.
    """
    reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
    num_pages = len(reader.pages)

    if num_pages == 1:
        text = reader.pages[0].extract_text() or ""
        result = parse_page_text(text)
        result["confidence"] = result.get("confidence", 0.95)
        result["raw_text_snippet"] = text[:4000]
        result["raw_text"] = text
        return result

    # Multi-page PDF: parse each page individually
    pages_results = []
    for i in range(num_pages):
        page_text = reader.pages[i].extract_text() or ""
        pages_results.append(parse_page_text(page_text))

    full_text = '\n'.join(p['raw_text'] for p in pages_results)
    pages_with_amounts = [p for p in pages_results if p['amount'] > 0]

    # Check if this document contains multiple distinct sub-invoices under one order
    is_multi_invoice = len(pages_with_amounts) > 1 and len(set(p['amount'] for p in pages_with_amounts)) > 1

    if is_multi_invoice:
        total_amount = round(sum(p['amount'] for p in pages_with_amounts), 2)
        tax_amount = round(sum(p['tax_amount'] for p in pages_with_amounts), 2)
        subtotal = round(sum(p['subtotal'] for p in pages_with_amounts), 2)

        # Look for overarching Order Number
        order_match = re.search(r'Order Number\s*[:\-]?\s*([A-Za-z0-9\-_/]+)', full_text, re.IGNORECASE)
        order_num = order_match.group(1).strip() if order_match else ""

        # Primary invoice/order reference
        inv_numbers = [p['invoice_number'] for p in pages_with_amounts if p['invoice_number']]
        primary_ref = order_num if order_num else (", ".join(inv_numbers[:3]) if inv_numbers else "")

        # Best vendor representation
        goods_vendors = [p['vendor'] for p in pages_with_amounts if p['vendor'] != 'Unknown Vendor' and 'seller services' not in p['vendor'].lower()]
        if 'amazon' in full_text.lower():
            if goods_vendors:
                vendor = f"Amazon.in ({goods_vendors[0]})"
            else:
                vendor = "Amazon.in"
        elif goods_vendors:
            vendor = goods_vendors[0]
        else:
            vendor = pages_results[0]['vendor']

        # Date from first invoice page with a valid explicit date
        best_date = pages_results[0]['date']
        for p in pages_results:
            if p['date'] and p['date'] != datetime.date.today().isoformat():
                best_date = p['date']
                break

        return {
            "vendor": vendor,
            "invoice_number": primary_ref,
            "amount": total_amount,
            "total_amount": total_amount,
            "tax_amount": tax_amount,
            "subtotal": subtotal,
            "grand_total": total_amount,
            "date": best_date,
            "confidence": 0.95 if total_amount > 0 else 0.35,
            "raw_text_snippet": full_text[:4000],
            "raw_text": full_text
        }
    else:
        # Single invoice document spanning multiple pages
        single_result = parse_page_text(full_text)
        if single_result['amount'] == 0.0 and pages_with_amounts:
            single_result['amount'] = pages_with_amounts[-1]['amount']
            single_result['total_amount'] = pages_with_amounts[-1]['amount']
            single_result['tax_amount'] = pages_with_amounts[-1]['tax_amount']
            single_result['subtotal'] = pages_with_amounts[-1]['subtotal']
            single_result['grand_total'] = pages_with_amounts[-1]['amount']

        single_result['confidence'] = 0.95 if single_result['amount'] > 0 else 0.35
        single_result['raw_text_snippet'] = full_text[:4000]
        single_result['raw_text'] = full_text
        return single_result


def extract_invoice_data(file_bytes: bytes, filename: str) -> dict:
    """
    Extracts real text from PDFs using PyPDF2, and images using Tesseract OCR.
    Extracts vendor, invoice number, invoice date, subtotal, tax amount, and total amount.
    Supports enterprise B2B tax invoices, multi-page invoice bundles, and payment/UPI app screenshots.
    """
    filename_lower = filename.lower()

    try:
        if filename_lower.endswith('.pdf'):
            return parse_multipage_pdf(file_bytes)
        elif filename_lower.endswith(('.png', '.jpg', '.jpeg', '.webp', '.bmp', '.tiff')):
            extracted_text = extract_text_from_image(file_bytes)
            if not extracted_text.strip():
                extracted_text = "No text could be extracted from the document."
            result = parse_page_text(extracted_text)
            result["confidence"] = result.get("confidence", 0.95)
            result["raw_text_snippet"] = extracted_text[:4000]
            result["raw_text"] = extracted_text
            return result
        else:
            return {
                "vendor": "Unknown Vendor",
                "invoice_number": "",
                "amount": 0.0,
                "total_amount": 0.0,
                "tax_amount": 0.0,
                "subtotal": 0.0,
                "grand_total": 0.0,
                "date": datetime.date.today().isoformat(),
                "confidence": 0.0,
                "raw_text_snippet": "Unsupported file format."
            }
    except Exception as e:
        return {
            "vendor": "Unknown Vendor",
            "invoice_number": "",
            "amount": 0.0,
            "total_amount": 0.0,
            "tax_amount": 0.0,
            "subtotal": 0.0,
            "grand_total": 0.0,
            "date": datetime.date.today().isoformat(),
            "confidence": 0.0,
            "raw_text_snippet": f"Failed to extract text: {str(e)}"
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
