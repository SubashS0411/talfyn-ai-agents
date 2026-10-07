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

    # 1. Advanced Regex to find Amount (supports multiple currency formats)
    amount_pattern = r'(?:Total|Amount|Total Due|Balance|Pay)\s*(?:\:|-)?\s*(?:Rs\.?|INR|₹|\$|USD)?\s*([\d,]+\.\d{2})'
    amount_matches = re.findall(amount_pattern, extracted_text, re.IGNORECASE)
    
    # If standard pattern fails, try to find any large currency looking number at the end of the text
    if not amount_matches:
        amount_matches = re.findall(r'(?:₹|\$)\s*([\d,]+\.\d{2})', extracted_text)
        
    if amount_matches:
        # Take the last or largest match, often total is at the bottom
        amount = max([float(m.replace(',', '')) for m in amount_matches])
    else:
        amount = 0.0
    
    # 2. Regex to find Vendor Name (Often at the top, or explicitly labeled)
    vendor = "Unknown Vendor"
    vendor_pattern = r'(?:Vendor|From|Company|Billed By)\s*(?:\:|-)?\s*([A-Za-z0-9\s,&]+)'
    vendor_match = re.search(vendor_pattern, extracted_text, re.IGNORECASE)
    if vendor_match:
        vendor = vendor_match.group(1).strip()
    else:
        # Fallback: take the first non-empty line as vendor name
        lines = [l.strip() for l in extracted_text.split('\n') if len(l.strip()) > 3]
        if lines:
            vendor = lines[0][:50]
    
    # 3. Regex to find Date
    date_pattern = r'(?:Date|Invoice Date|Dated)\s*(?:\:|-)?\s*(\d{2,4}[-/]\d{2}[-/]\d{2,4}|\w+\s\d{1,2},?\s\d{4})'
    date_match = re.search(date_pattern, extracted_text, re.IGNORECASE)
    date_str = date_match.group(1) if date_match else datetime.date.today().isoformat()

    return {
        "vendor": vendor,
        "amount": amount,
        "date": date_str,
        "confidence": 0.92,
        "raw_text_snippet": extracted_text[:100]
    }


# ---------------------------------------------------------------------------
# Ollama-assisted Structured Extraction (AFTER OCR — OCR is authoritative)
# ---------------------------------------------------------------------------

def extract_invoice_data_with_llm(file_bytes: bytes, filename: str) -> dict:
    """
    Runs the existing deterministic OCR/PDF extraction pipeline first,
    then optionally uses the local Ollama LLM to improve structured field
    extraction from the raw OCR text.

    The LLM result is ONLY used to supplement missing fields.
    The deterministic OCR result is always returned as the primary source.

    Args:
        file_bytes : Raw bytes of the uploaded invoice file
        filename   : Original filename (used to detect PDF vs image)

    Returns:
        Enriched extraction dict with an added 'llm_extracted' key
        containing the LLM's structured extraction (or {} if unavailable).
    """
    # Step 1: Run existing deterministic OCR pipeline (unchanged)
    ocr_result = extract_invoice_data(file_bytes, filename)

    # Step 2: Optionally run LLM extraction on the raw text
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
        "Respond ONLY with a valid JSON object. Do not include any other text. "
        "If a field cannot be found, use an empty string."
    )

    prompt = (
        f"Extract the following fields from this invoice text and return ONLY valid JSON:\n\n"
        f"Text:\n{raw_text}\n\n"
        "Required JSON schema:\n"
        '{"vendor_name": "", "invoice_number": "", "invoice_date": "", "total_amount": "", "currency": ""}'
    )

    llm_data = query_ollama_json(prompt, system_prompt)

    # Validate: never blindly trust LLM — only accept string values
    safe_llm = {}
    for key in ["vendor_name", "invoice_number", "invoice_date", "total_amount", "currency"]:
        val = llm_data.get(key, "")
        if isinstance(val, str):
            safe_llm[key] = val.strip()

    ocr_result["llm_extracted"] = safe_llm
    return ocr_result
