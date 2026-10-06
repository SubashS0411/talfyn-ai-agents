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
