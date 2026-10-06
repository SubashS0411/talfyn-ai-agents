const fs = require('fs');
const path = require('path');

const baseDir = path.join(__dirname, '..', 'frontend', 'src', 'pages');

const template = (name, title, description, endpoint, icon) => `import React, { useState, useEffect } from 'react';
import { ${icon} } from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';

export const ${name} = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000${endpoint}', {
        headers: { 'Authorization': \`Bearer \${token}\` }
      });
      if (!res.ok) {
        if (res.status === 404) {
          setData([]);
          return;
        }
        throw new Error('Failed to fetch data');
      }
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error(err);
      setError('Could not load data. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>${title}</h1>
        <p style={{ color: 'var(--text-secondary)' }}>${description}</p>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : data.length === 0 ? (
        <EmptyState 
          icon={${icon}}
          title="No Data Found"
          description="There is currently no data to display for this section."
        />
      ) : (
        <div>Data loaded</div>
      )}
    </div>
  );
};
`;

const pages = [
  { name: 'AdminUsers', title: 'Platform Users', desc: 'Manage users across all companies.', ep: '/api/admin/users', icon: 'Users' },
  { name: 'AdminAgents', title: 'AI Agents', desc: 'Configure and monitor AI agent infrastructure.', ep: '/api/admin/agents', icon: 'Bot' },
  { name: 'AdminAiActivity', title: 'AI Activity Logs', desc: 'Global view of all AI agent processing.', ep: '/api/admin/ai-activity', icon: 'Activity' },
  { name: 'AdminKnowledge', title: 'Global Knowledge Base', desc: 'Platform-level knowledge and rules.', ep: '/api/admin/knowledge', icon: 'Database' },
  { name: 'AdminIntegrations', title: 'Platform Integrations', desc: 'Manage system-wide integrations.', ep: '/api/admin/integrations', icon: 'Link' },
  { name: 'AdminPlans', title: 'Plans & Usage', desc: 'Manage subscription plans and monitor usage.', ep: '/api/admin/plans', icon: 'CreditCard' },
  { name: 'AdminSystemHealth', title: 'System Health', desc: 'Detailed view of platform microservices.', ep: '/api/admin/system-health', icon: 'HeartPulse' },
  { name: 'AdminAuditLogs', title: 'Global Audit Logs', desc: 'Immutable platform audit trail.', ep: '/api/admin/audit-logs', icon: 'History' },
  { name: 'AdminSupport', title: 'Support Tickets', desc: 'Manage support requests from companies.', ep: '/api/admin/support', icon: 'LifeBuoy' },
  { name: 'AdminSettings', title: 'Platform Settings', desc: 'Configure core platform parameters.', ep: '/api/admin/settings', icon: 'Settings' },

  { name: 'BankReconciliation', title: 'Bank Reconciliation', desc: 'Match bank transactions to ledger entries.', ep: '/api/bank-reconciliation', icon: 'Landmark' },
  { name: 'Payments', title: 'Payments', desc: 'Track outgoing and upcoming payments.', ep: '/api/payments', icon: 'Banknote' },
  { name: 'Reports', title: 'Financial Reports', desc: 'Generate and review financial analytics.', ep: '/api/reports', icon: 'PieChart' },
  { name: 'Approvals', title: 'Approvals Inbox', desc: 'Review requested approvals.', ep: '/api/approvals', icon: 'CheckSquare' },
  { name: 'Documents', title: 'Document Storage', desc: 'Manage uploaded financial documents.', ep: '/api/documents', icon: 'Files' },
  { name: 'Knowledge', title: 'Company Knowledge & Policies', desc: 'Upload custom rules and policies for AI agents.', ep: '/api/knowledge', icon: 'BookOpen' },
  { name: 'Integrations', title: 'Company Integrations', desc: 'Connect your ERP and bank accounts.', ep: '/api/integrations', icon: 'Puzzle' },
  { name: 'AuditTrail', title: 'Company Audit Trail', desc: 'Review all actions taken by users and AI.', ep: '/api/audit', icon: 'ListOrdered' }
];

pages.forEach(p => {
  const file = path.join(baseDir, p.name + ".jsx");
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, template(p.name, p.title, p.desc, p.ep, p.icon));
    console.log('Created:', file);
  } else {
    console.log('Exists:', file);
  }
});
