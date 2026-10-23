const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { initNeo4j } = require('./services/neo4jSync');
const { closeDriver } = require('./services/neo4jService');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const healthRoute = require('./routes/health');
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
const emailRoutes = require('./routes/email');
const invoiceAgentRoutes  = require('./routes/invoiceAgentRoutes');
const expenseAgentRoutes  = require('./routes/expenseAgentRoutes');
const bankReconAgentRoutes = require('./routes/bankReconAgentRoutes');
const paymentAgentRoutes   = require('./routes/paymentAgentRoutes');
const fraudAgentRoutes     = require('./routes/fraudAgentRoutes');
const reportingAgentRoutes = require('./routes/reportingAgentRoutes');
const orchestratorRoutes   = require('./routes/orchestratorRoutes');
const { initPaymentScheduler } = require('./agents/paymentAgent/followUpScheduler');
const { startOrchestratorWorker } = require('./services/queueService');

// Ensure new models are registered with Mongoose at startup
require('./models/AuditLog');
require('./models/FraudAlert');
require('./models/Report');
require('./models/Integration');
require('./models/AdminIntegration');
require('./models/Plan');
require('./models/SupportTicket');
require('./models/AdminKnowledge');
require('./models/PlatformSetting');
require('./models/Document');

const app = express();

app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5174', 'http://127.0.0.1:5174', 'http://localhost:3000', 'http://127.0.0.1:3000']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static('uploads'));

// Connect to MongoDB with automatic local fallback
const primaryMongoUri = process.env.MONGO_URI || process.env.MONGODB_URL;
const localMongoUri = process.env.LOCAL_MONGO_URI || 'mongodb://127.0.0.1:27017/talfynai';

async function connectDatabase() {
  if (primaryMongoUri) {
    try {
      console.log('Connecting to Primary MongoDB (Atlas)...');
      await mongoose.connect(primaryMongoUri, { serverSelectionTimeoutMS: 3500 });
      console.log('Connected to Primary MongoDB (Atlas)');
      return;
    } catch (atlasErr) {
      console.warn('MongoDB Atlas connection failed (' + atlasErr.message + '). Falling back to Local MongoDB...');
    }
  }

  try {
    await mongoose.connect(localMongoUri, { serverSelectionTimeoutMS: 3500 });
    console.log('Connected to Local MongoDB (127.0.0.1:27017/talfynai)');
  } catch (localErr) {
    console.error('All MongoDB connection attempts failed:', localErr);
  }
}

connectDatabase().then(() => {
  initNeo4j().then(() => {
    console.log('Connected to Neo4j Graph DB (schema & indexes verified)');
  }).catch(err => {
    console.warn('[server] Neo4j init note (non-fatal):', err.message);
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/health', healthRoute);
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
app.use('/api/email', emailRoutes);

// ── Central Orchestrator & Agent routes ───────────────────────────────────────
app.use('/api/orchestrator',     orchestratorRoutes);
app.use('/api/agent/invoice',    invoiceAgentRoutes);
app.use('/api/agent/expense',    expenseAgentRoutes);
app.use('/api/agent/bank-recon', bankReconAgentRoutes);
app.use('/api/agent/payment',    paymentAgentRoutes);
app.use('/api/agent/fraud',      fraudAgentRoutes);
app.use('/api/agent/reporting',  reportingAgentRoutes);

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'Talfyn AI Node.js Backend is running' });
});

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  initPaymentScheduler().catch(err => console.warn('[server] Scheduler init note:', err.message));
  try {
    startOrchestratorWorker();
  } catch (err) {
    console.warn('[server] Orchestrator worker init note:', err.message);
  }
});


// Graceful shutdown
const gracefulShutdown = async (signal) => {
  console.log(`Received ${signal}. Closing connections gracefully...`);
  try {
    await closeDriver();
  } catch (err) {
    console.warn('Neo4j close error:', err.message);
  }
  process.exit(0);
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
