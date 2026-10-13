const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/auth');
const BankTransaction = require('../models/BankTransaction');
const Invoice = require('../models/Invoice');
const axios = require('axios');
const { runBankReconAgent } = require('../agents/bankReconAgent/index');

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

    const insertedDocs = await BankTransaction.insertMany(generatedTransactions);

    // AI RECONCILIATION: Trigger the Bank Reconciliation Agent asynchronously
    setImmediate(async () => {
      for (const txn of insertedDocs) {
        try {
          await runBankReconAgent(txn._id.toString(), { triggeredBy: req.user.sub || req.user.id });
        } catch (agentErr) {
          console.error(`[bankUpload] BankReconAgent failed for txn ${txn._id}:`, agentErr.message);
        }
      }
    });

    res.status(201).json({ message: 'Bank feed processed successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to process bank feed' });
  }
});

module.exports = router;
