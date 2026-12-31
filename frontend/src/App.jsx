import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Login } from './pages/Login';
import { Landing } from './pages/Landing';
import { DashboardLayout } from './layouts/DashboardLayout/DashboardLayout';
import { Dashboard } from './pages/Dashboard';
import { Invoices } from './pages/Invoices';
import { InvoiceReview } from './pages/InvoiceReview';
import { Inbox } from './pages/Inbox';
import { Expenses } from './pages/Expenses';
import { ExpenseReview } from './pages/ExpenseReview';
import { BenefitsUtilized } from './pages/BenefitsUtilized';
import { FraudRisk } from './pages/FraudRisk';
import { Settings } from './pages/Settings';
import { Team } from './pages/Team';
import { AdminLayout } from './layouts/AdminLayout/AdminLayout';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminCompanies } from './pages/AdminCompanies';
import { AdminCompanyDetail } from './pages/AdminCompanyDetail';
import { AdminUsers } from './pages/AdminUsers';
import { AdminAgents } from './pages/AdminAgents';
import { AdminAiActivity } from './pages/AdminAiActivity';
import { AdminKnowledge } from './pages/AdminKnowledge';
import { AdminIntegrations } from './pages/AdminIntegrations';
import { AdminPlans } from './pages/AdminPlans';
import { AdminSystemHealth } from './pages/AdminSystemHealth';
import { AdminAuditLogs } from './pages/AdminAuditLogs';
import { AdminSupport } from './pages/AdminSupport';
import { AdminSettings } from './pages/AdminSettings';

import { BankReconciliation } from './pages/BankReconciliation';
import { Payments } from './pages/Payments';
import { Reports } from './pages/Reports';
import { Approvals } from './pages/Approvals';
import { Escalations } from './pages/Escalations';
import { Documents } from './pages/Documents';
import { Knowledge } from './pages/Knowledge';
import { Integrations } from './pages/Integrations';
import { AuditTrail } from './pages/AuditTrail';
import { ToastContainer } from './components/Toast/Toast';

function App() {
  return (
    <>
      <ToastContainer />
      <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/admin/login" element={<Login />} />
      
      {/* Protected Routes inside Layout */}
      <Route element={<DashboardLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/inbox" element={<Inbox />} />
        <Route path="/invoices" element={<Invoices />} />
        <Route path="/invoices/:id" element={<InvoiceReview />} />
        <Route path="/expenses" element={<Expenses />} />
        <Route path="/expenses/:id" element={<ExpenseReview />} />
        <Route path="/benefits-utilized" element={<BenefitsUtilized />} />
        <Route path="/fraud-risk" element={<FraudRisk />} />
        <Route path="/bank-reconciliation" element={<BankReconciliation />} />
        <Route path="/payments" element={<Payments />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/approvals" element={<Approvals />} />
        <Route path="/escalations" element={<Escalations />} />
        <Route path="/documents" element={<Documents />} />
        <Route path="/knowledge" element={<Knowledge />} />
        <Route path="/integrations" element={<Integrations />} />
        <Route path="/team" element={<Team />} />
        <Route path="/audit" element={<AuditTrail />} />
        <Route path="/settings" element={<Settings />} />
      </Route>

      {/* Super Admin Routes */}
      <Route element={<AdminLayout />}>
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/companies" element={<AdminCompanies />} />
        <Route path="/admin/companies/:id" element={<AdminCompanyDetail />} />
        <Route path="/admin/users" element={<AdminUsers />} />
        <Route path="/admin/agents" element={<AdminAgents />} />
        <Route path="/admin/ai-activity" element={<AdminAiActivity />} />
        <Route path="/admin/knowledge" element={<AdminKnowledge />} />
        <Route path="/admin/integrations" element={<AdminIntegrations />} />
        <Route path="/admin/plans" element={<AdminPlans />} />
        <Route path="/admin/system-health" element={<AdminSystemHealth />} />
        <Route path="/admin/audit-logs" element={<AdminAuditLogs />} />
        <Route path="/admin/support" element={<AdminSupport />} />
        <Route path="/admin/settings" element={<AdminSettings />} />
      </Route>
      
      {/* Catch all fallback */}
      <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
      </Routes>
    </>
  );
}

export default App;
