const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const BankTransaction = require('../models/BankTransaction');
const Invoice = require('../models/Invoice');
const axios = require('axios');

// GET: List bank transactions
router.get('/transactions', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const transactions = await BankTransaction.find({ companyId }).sort({ date: -1 });
    res.json(transactions);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch bank transactions' });
  }
});

// POST: Simulate uploading a bank feed
router.post('/upload', authenticateToken, async (req, res) => {
  try {
    const companyId = req.user.company_id;
    
    const Expense = require('../models/Expense');
    
    // Fetch real ledger items to simulate a real bank feed hitting the account
    const pendingInvoices = await Invoice.find({ companyId, status: 'approved' }).limit(3);
    const pendingExpenses = await Expense.find({ companyId, status: 'approved' }).limit(2);
    
    let generatedTransactions = [];

    // Simulate invoice payouts
    for (let inv of pendingInvoices) {
      const vendorName = inv.extractedData?.vendor || 'Unknown Vendor';
      const amount = inv.extractedData?.amount || Math.floor(Math.random() * 1000) + 100;
      
      generatedTransactions.push({
        companyId,
        date: new Date(),
        // Bank feeds often have messy descriptions
        description: `ACH TRANSFER - ${vendorName.substring(0, 10).toUpperCase()} - REF#${Math.floor(Math.random()*9999)}`,
        amount: amount,
        type: 'debit',
        status: 'unmatched'
      });
    }

    // Simulate expense reimbursements
    for (let exp of pendingExpenses) {
      generatedTransactions.push({
        companyId,
        date: new Date(),
        description: `DIRECT DEP REIMB - ${exp.category.toUpperCase()}`,
        amount: exp.amount,
        type: 'debit',
        status: 'unmatched'
      });
    }

    // Add one organic deposit
    generatedTransactions.push({
      companyId,
      date: new Date(),
      description: 'STRIPE PAYOUT SETTLEMENT',
      amount: Math.floor(Math.random() * 8000) + 2000,
      type: 'credit',
      status: 'unmatched'
    });

    await BankTransaction.insertMany(generatedTransactions);

    // AI RECONCILIATION: Use the Python ML Matcher
    const inserted = await BankTransaction.find({ companyId, status: 'unmatched', type: 'debit' });
    const approvedInvoices = await Invoice.find({ companyId, status: 'approved' });

    if (inserted.length > 0 && approvedInvoices.length > 0) {
      // Map to Python format
      const pyTransactions = inserted.map(txn => ({
        id: txn._id.toString(),
        date: txn.date.toISOString().split('T')[0],
        description: txn.description,
        amount: txn.amount,
        type: txn.type
      }));

      const pyLedger = approvedInvoices.map(inv => ({
        id: inv._id.toString(),
        type: 'Invoice',
        vendor_or_category: inv.extractedData?.vendor || 'Unknown',
        amount: inv.extractedData?.amount || 0,
        date: inv.createdAt.toISOString().split('T')[0]
      }));

      try {
        const mlResponse = await axios.post('http://127.0.0.1:8001/api/reconcile/explain', {
          transactions: pyTransactions,
          ledger: pyLedger
        });

        const matches = mlResponse.data.matches;
        for (let match of matches) {
          await BankTransaction.findByIdAndUpdate(match.transaction_id, {
            status: 'matched',
            matchedTo: { modelType: 'Invoice', entityId: match.matched_ledger_id },
            aiMatchConfidence: match.confidence,
            aiMatchExplanation: match.explanation
          });
        }
      } catch (mlErr) {
        console.error('Python ML Bank Matcher Error:', mlErr.message);
      }
    }

    res.status(201).json({ message: 'Bank feed processed successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to process bank feed' });
  }
});

module.exports = router;
