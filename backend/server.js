require('dotenv').config({ path: '../.env' });
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const companyRoutes = require('./routes/company');
const invoiceRoutes = require('./routes/invoices');
const expenseRoutes = require('./routes/expenses');
const dashboardRoutes = require('./routes/dashboard');
const inboxRoutes = require('./routes/inbox');
const bankRoutes = require('./routes/bank');
const fraudRoutes = require('./routes/fraud');
const reportsRoutes = require('./routes/reports');
const paymentsRoutes = require('./routes/payments');
const approvalsRoutes = require('./routes/approvals');
const knowledgeRoutes = require('./routes/knowledge');
const auditRoutes = require('./routes/audit');
const integrationsRoutes = require('./routes/integrations');
const documentsRoutes = require('./routes/documents');

const app = express();

app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static('uploads'));

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URL)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/company', companyRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/inbox', inboxRoutes);
app.use('/api/bank', bankRoutes);
app.use('/api/fraud-risk', fraudRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/approvals', approvalsRoutes);
app.use('/api/knowledge', knowledgeRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/integrations', integrationsRoutes);
app.use('/api/documents', documentsRoutes);

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'Talfyn AI Node.js Backend is running' });
});

const PORT = 8000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
