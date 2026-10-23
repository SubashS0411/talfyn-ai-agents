'use strict';

/**
 * bankFeedParser.js
 *
 * Robust, production-grade parser for bank statements and bank feeds.
 * Parses CSV and JSON formats into normalized BankTransaction records:
 * {
 *   date: Date,
 *   description: string,
 *   amount: number,
 *   type: 'debit' | 'credit',
 *   reference?: string
 * }
 */

// Helper to parse CSV lines while respecting quoted values containing commas
function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"' || char === "'") {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim().replace(/^["']|["']$/g, ''));
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim().replace(/^["']|["']$/g, ''));
  return result;
}

// Clean and convert string numbers like "$1,250.50" or "(250.00)" or "-₹350" to float
function parseNumber(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : Math.abs(val);
  if (!val) return 0;
  let str = String(val).trim();
  // Check parentheses for negative: (500) -> -500
  const isParenNeg = /^\(.*\)$/.test(str);
  str = str.replace(/[$,₹€£()]/g, '').replace(/,/g, '').trim();
  const num = parseFloat(str);
  if (isNaN(num)) return 0;
  return isParenNeg ? -Math.abs(num) : num;
}

// Parse various date formats: YYYY-MM-DD, DD/MM/YYYY, MM/DD/YYYY, etc.
function parseDate(val) {
  if (!val) return new Date();
  if (val instanceof Date && !isNaN(val)) return val;
  const str = String(val).trim();
  
  // Try direct standard parse
  const d = new Date(str);
  if (!isNaN(d.getTime())) return d;

  // Try DD/MM/YYYY or DD-MM-YYYY
  const parts = str.split(/[/-]/);
  if (parts.length === 3) {
    if (parts[2].length === 4) { // DD/MM/YYYY or MM/DD/YYYY
      const day = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const year = parseInt(parts[2], 10);
      const testDate = new Date(year, month, day);
      if (!isNaN(testDate.getTime())) return testDate;
    }
  }

  return new Date();
}

/**
 * Parse CSV content into an array of bank transactions
 * @param {string} csvText
 * @returns {Array<Object>}
 */
function parseBankCSV(csvText) {
  const lines = csvText.split(/\r?\n/).filter(line => line.trim().length > 0);
  if (lines.length < 2) return [];

  const header = parseCSVLine(lines[0]).map(h => h.toLowerCase().trim().replace(/[^a-z0-9]/g, ''));

  // Find column indices
  let dateIdx = header.findIndex(h => h.includes('date'));
  let descIdx = header.findIndex(h => h.includes('desc') || h.includes('memo') || h.includes('narration') || h.includes('payee') || h.includes('particular'));
  let amountIdx = header.findIndex(h => h === 'amount' || h === 'total');
  let typeIdx = header.findIndex(h => h === 'type' || h === 'trantype' || h === 'action');
  let debitIdx = header.findIndex(h => h.includes('debit') || h.includes('withdrawal') || h.includes('spent') || h.includes('dr'));
  let creditIdx = header.findIndex(h => h.includes('credit') || h.includes('deposit') || h.includes('received') || h.includes('cr'));
  let refIdx = header.findIndex(h => h.includes('ref') || h.includes('cheque') || h.includes('check') || h.includes('id'));

  // Fallback defaults if header matching failed
  if (dateIdx === -1) dateIdx = 0;
  if (descIdx === -1) descIdx = 1;
  if (amountIdx === -1 && debitIdx === -1 && creditIdx === -1) amountIdx = 2;

  const transactions = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVLine(lines[i]);
    if (cols.length < 2) continue;

    const dateVal = cols[dateIdx];
    const descVal = cols[descIdx] || 'Bank Transaction';
    if (!descVal.trim()) continue;

    let amount = 0;
    let type = 'debit';

    if (debitIdx !== -1 || creditIdx !== -1) {
      // Split debit/credit columns
      const debitVal = debitIdx !== -1 ? parseNumber(cols[debitIdx]) : 0;
      const creditVal = creditIdx !== -1 ? parseNumber(cols[creditIdx]) : 0;

      if (debitVal > 0) {
        amount = debitVal;
        type = 'debit';
      } else if (creditVal > 0) {
        amount = creditVal;
        type = 'credit';
      } else if (amountIdx !== -1) {
        amount = Math.abs(parseNumber(cols[amountIdx]));
        type = (typeIdx !== -1 && cols[typeIdx]?.toLowerCase().includes('cr')) ? 'credit' : 'debit';
      }
    } else if (amountIdx !== -1) {
      const rawNum = parseNumber(cols[amountIdx]);
      amount = Math.abs(rawNum);
      if (typeIdx !== -1) {
        const rawType = String(cols[typeIdx] || '').toLowerCase();
        if (rawType.includes('cr') || rawType.includes('dep') || rawType.includes('in')) {
          type = 'credit';
        } else {
          type = 'debit';
        }
      } else {
        // Sign-based: negative is debit, positive is credit
        type = rawNum < 0 ? 'debit' : 'credit';
      }
    }

    if (amount <= 0) continue;

    const reference = refIdx !== -1 ? cols[refIdx] : undefined;

    transactions.push({
      date: parseDate(dateVal),
      description: descVal.trim(),
      amount: Math.round(amount * 100) / 100,
      type: type,
      reference: reference || null
    });
  }

  return transactions;
}

/**
 * Parse JSON bank feed data
 * @param {string|Array} jsonData
 * @returns {Array<Object>}
 */
function parseBankJSON(jsonData) {
  let list = [];
  if (typeof jsonData === 'string') {
    try {
      const parsed = JSON.parse(jsonData);
      list = Array.isArray(parsed) ? parsed : (parsed.transactions || parsed.data || []);
    } catch (e) {
      return [];
    }
  } else if (Array.isArray(jsonData)) {
    list = jsonData;
  }

  const transactions = [];
  for (const item of list) {
    if (!item) continue;
    const desc = item.description || item.narration || item.payee || item.memo || 'Bank Transaction';
    const rawAmt = item.amount !== undefined ? parseNumber(item.amount) : 0;
    let type = item.type ? String(item.type).toLowerCase() : (rawAmt < 0 ? 'debit' : 'credit');
    if (!['credit', 'debit'].includes(type)) {
      type = type.includes('cr') || type.includes('dep') ? 'credit' : 'debit';
    }

    const amount = Math.abs(rawAmt);
    if (amount <= 0) continue;

    transactions.push({
      date: parseDate(item.date || item.transactionDate),
      description: desc.trim(),
      amount: Math.round(amount * 100) / 100,
      type: type,
      reference: item.reference || item.ref || null
    });
  }

  return transactions;
}

/**
 * Universal feed parser that accepts buffer/string and auto-detects format
 * @param {string|Buffer} content
 * @param {string} [filename]
 * @returns {Array<Object>}
 */
function parseBankFeed(content, filename = '') {
  const text = typeof content === 'string' ? content : content.toString('utf-8');
  const lowerName = filename.toLowerCase();

  if (lowerName.endsWith('.json') || text.trim().startsWith('[') || text.trim().startsWith('{')) {
    const jsonResult = parseBankJSON(text);
    if (jsonResult.length > 0) return jsonResult;
  }

  return parseBankCSV(text);
}

module.exports = {
  parseBankCSV,
  parseBankJSON,
  parseBankFeed
};
