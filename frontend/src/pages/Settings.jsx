import React, { useState, useEffect } from 'react';
import { 
  Bell, 
  Shield, 
  User, 
  LogOut, 
  Mail, 
  Send, 
  Bot, 
  Sliders, 
  Building, 
  CheckCircle2, 
  Save, 
  Trash2, 
  AlertTriangle,
  Lock,
  Globe,
  DollarSign,
  Sparkles
} from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Input } from '../components/Input/Input';
import { Badge } from '../components/Badge/Badge';
import { showToast } from '../components/Toast/Toast';
import './Settings.css';

export const Settings = () => {
  const [profile, setProfile] = useState({ 
    name: 'Finance Administrator', 
    email: 'admin@talfyn.ai',
    role: 'Enterprise Admin',
    company: 'Symbiosis Enterprise Inc'
  });

  const [aiSettings, setAiSettings] = useState({
    autoApprovalLimit: 25000,
    confidenceThreshold: 85,
    reasoningModel: 'Qwen 3 DeepAudit (Recommended)',
    anomalySensitivity: 'Balanced (0.75 Dev)',
    autoReconMatching: true
  });

  const [accountingDefaults, setAccountingDefaults] = useState({
    currency: 'INR (₹)',
    standardTerms: 'Net 30 Days',
    fiscalYearStart: 'April 1 (Ind AS)',
    timezone: 'Asia/Kolkata (IST)'
  });

  const [notifications, setNotifications] = useState({
    emailAlerts: true,
    autoApproval: true,
    dailyDigest: false,
    paymentReminders: true,
    bankDiscrepancy: true
  });

  const [security, setSecurity] = useState({
    mfa: false,
    sessionTimeout: '30m'
  });

  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    // Fetch user profile from JWT token
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      if (token) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setProfile(prev => ({
          ...prev,
          name: payload.name || prev.name,
          email: payload.email || prev.email,
          role: payload.role || prev.role
        }));
      }
    } catch (err) {
      console.error('Failed to decode token for profile:', err);
    }
  }, []);

  const handleSendTestEmail = async () => {
    setIsSendingTestEmail(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/email/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ email: profile.email })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to dispatch test email');

      showToast('success', 'Email Delivered', `Test notification dispatched to ${profile.email}!`);
    } catch (err) {
      showToast('error', 'Email Delivery Failed', err.message);
    } finally {
      setIsSendingTestEmail(false);
    }
  };

  const handleSaveAll = () => {
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      showToast('success', 'Preferences Synced', 'All enterprise configurations and AI agent thresholds have been updated.');
    }, 400);
  };

  const handleClearCache = () => {
    sessionStorage.clear();
    showToast('info', 'Workspace Cache Cleared', 'Temporary local application cache was successfully cleared.');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('talfyn_token');
    window.location.href = '/login';
  };

  const initials = profile.name
    ? profile.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : 'FA';

  return (
    <div className="settings-page">
      {/* Top Header */}
      <header className="settings-header">
        <div>
          <h1>Enterprise Settings & Workspace Preferences</h1>
          <p>Configure autonomous AI agent thresholds, notification pipelines, accounting defaults, and security governance.</p>
        </div>

        <div className="settings-header-actions">
          <div className="sync-status-indicator">
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10b981' }} />
            <span>Ledger Synced</span>
          </div>

          <Button onClick={handleSaveAll} disabled={isSaving}>
            <Save size={15} style={{ marginRight: '0.4rem' }} />
            {isSaving ? 'Saving...' : 'Save All Preferences'}
          </Button>
        </div>
      </header>

      {/* 2-Column Responsive Workspace Grid */}
      <div className="settings-grid">
        
        {/* Left Column: Profile, AI Agent Config, Accounting Defaults */}
        <div className="settings-col">
          
          {/* 1. User Identity & Profile Card */}
          <section className="settings-card">
            <div className="settings-card-header">
              <h3 className="settings-card-title">
                <span className="settings-card-icon">
                  <User size={18} />
                </span>
                User Identity & Corporate Profile
              </h3>
              <Badge variant="success">Verified Account</Badge>
            </div>

            <div className="profile-identity-box">
              <div className="profile-avatar-circle">
                {initials}
              </div>
              <div className="profile-details-group">
                <span className="profile-name-text">{profile.name}</span>
                <div className="profile-role-chips">
                  <Badge variant="default">{profile.role}</Badge>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{profile.company}</span>
                </div>
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label>Full Display Name</label>
                <input 
                  type="text" 
                  className="form-input-control" 
                  value={profile.name} 
                  onChange={e => setProfile({ ...profile, name: e.target.value })} 
                />
              </div>
              <div className="form-field">
                <label>Corporate Email (SSO Linked)</label>
                <input 
                  type="email" 
                  className="form-input-control" 
                  value={profile.email} 
                  disabled 
                  style={{ opacity: 0.7, cursor: 'not-allowed' }}
                />
              </div>
            </div>
          </section>

          {/* 2. Autonomous AI Agent Preferences Card */}
          <section className="settings-card">
            <div className="settings-card-header">
              <h3 className="settings-card-title">
                <span className="settings-card-icon" style={{ backgroundColor: '#faf5ff', color: '#7e22ce' }}>
                  <Bot size={18} />
                </span>
                Autonomous AI Agent Engine
              </h3>
              <Badge variant="warning">Qwen 3 Active</Badge>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label>Autonomous Approval Limit (₹)</label>
                <input 
                  type="number" 
                  className="form-input-control" 
                  value={aiSettings.autoApprovalLimit} 
                  onChange={e => setAiSettings({ ...aiSettings, autoApprovalLimit: Number(e.target.value) })}
                  title="Invoices below this value with zero anomalies can be auto-approved."
                />
                <span style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '2px' }}>
                  Invoices & expenses below this amount auto-process if risk score is low.
                </span>
              </div>

              <div className="form-field">
                <label>OCR Extraction Confidence Gate (%)</label>
                <input 
                  type="number" 
                  className="form-input-control" 
                  value={aiSettings.confidenceThreshold} 
                  onChange={e => setAiSettings({ ...aiSettings, confidenceThreshold: Number(e.target.value) })}
                  min="50" 
                  max="99"
                />
                <span style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '2px' }}>
                  Documents below this threshold are routed to human review.
                </span>
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label>LLM Forensic Reasoning Model</label>
                <select 
                  className="form-select"
                  value={aiSettings.reasoningModel}
                  onChange={e => setAiSettings({ ...aiSettings, reasoningModel: e.target.value })}
                >
                  <option>Qwen 3 DeepAudit (Recommended)</option>
                  <option>Qwen 2.5 Fast OCR Engine</option>
                  <option>Hybrid On-Device / Cloud Fallback</option>
                </select>
              </div>

              <div className="form-field">
                <label>Isolation Forest Sensitivity</label>
                <select 
                  className="form-select"
                  value={aiSettings.anomalySensitivity}
                  onChange={e => setAiSettings({ ...aiSettings, anomalySensitivity: e.target.value })}
                >
                  <option>Strict (0.50 Outlier Threshold)</option>
                  <option>Balanced (0.75 Dev)</option>
                  <option>Permissive (0.90 Dev)</option>
                </select>
              </div>
            </div>

            <label className="toggle-item-row" style={{ marginTop: '0.5rem' }}>
              <input 
                type="checkbox" 
                className="toggle-input"
                checked={aiSettings.autoReconMatching}
                onChange={e => setAiSettings({ ...aiSettings, autoReconMatching: e.target.checked })}
              />
              <div className="toggle-content">
                <span className="toggle-title">Autonomous 2-Way Ledger Matching</span>
                <span className="toggle-desc">Auto-reconcile bank statement CSV feeds against approved invoices and claims</span>
              </div>
            </label>
          </section>

          {/* 3. Accounting & Financial Defaults */}
          <section className="settings-card">
            <div className="settings-card-header">
              <h3 className="settings-card-title">
                <span className="settings-card-icon" style={{ backgroundColor: '#ecfdf5', color: '#059669' }}>
                  <Building size={18} />
                </span>
                Company Accounting & Tax Standards
              </h3>
              <Badge variant="default">Ind AS 115</Badge>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label>Primary Accounting Currency</label>
                <select 
                  className="form-select"
                  value={accountingDefaults.currency}
                  onChange={e => setAccountingDefaults({ ...accountingDefaults, currency: e.target.value })}
                >
                  <option>INR (₹) - Indian Rupee</option>
                  <option>USD ($) - US Dollar</option>
                  <option>EUR (€) - Euro</option>
                  <option>GBP (£) - British Pound</option>
                </select>
              </div>

              <div className="form-field">
                <label>Default AP Vendor Payment Terms</label>
                <select 
                  className="form-select"
                  value={accountingDefaults.standardTerms}
                  onChange={e => setAccountingDefaults({ ...accountingDefaults, standardTerms: e.target.value })}
                >
                  <option>Net 15 Days</option>
                  <option>Net 30 Days</option>
                  <option>Net 45 Days</option>
                  <option>Net 60 Days</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label>Fiscal Reporting Cycle</label>
                <input 
                  type="text" 
                  className="form-input-control" 
                  value={accountingDefaults.fiscalYearStart} 
                  readOnly 
                />
              </div>

              <div className="form-field">
                <label>Workspace Regional Timezone</label>
                <input 
                  type="text" 
                  className="form-input-control" 
                  value={accountingDefaults.timezone} 
                  readOnly 
                />
              </div>
            </div>
          </section>

        </div>

        {/* Right Column: Communications, Security, Session Governance */}
        <div className="settings-col">

          {/* 4. Automated Email Engine & Dispatcher Card */}
          <section className="settings-card">
            <div className="settings-card-header">
              <h3 className="settings-card-title">
                <span className="settings-card-icon" style={{ backgroundColor: '#eff6ff', color: '#2563eb' }}>
                  <Mail size={18} />
                </span>
                Automated Email Engine & Sandbox
              </h3>
              <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#065f46', backgroundColor: '#d1fae5', padding: '2px 8px', borderRadius: '12px' }}>
                Active Mailer (Mailpit)
              </span>
            </div>

            <div className="email-test-box">
              <div className="email-test-top">
                <div>
                  <strong style={{ fontSize: '0.85rem', color: '#0f172a' }}>Test Automated Dispatcher</strong>
                  <p style={{ margin: '2px 0 0 0', fontSize: '0.75rem', color: '#64748b' }}>
                    Sends a live simulated AP notification to <strong>{profile.email}</strong>
                  </p>
                </div>

                <Button 
                  variant="secondary" 
                  size="sm"
                  onClick={handleSendTestEmail}
                  disabled={isSendingTestEmail}
                >
                  <Send size={13} style={{ marginRight: '0.35rem' }} />
                  {isSendingTestEmail ? 'Sending...' : 'Dispatch Test'}
                </Button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <label className="toggle-item-row">
                <input 
                  type="checkbox" 
                  className="toggle-input"
                  checked={notifications.paymentReminders}
                  onChange={e => setNotifications({ ...notifications, paymentReminders: e.target.checked })}
                />
                <div className="toggle-content">
                  <span className="toggle-title">Automated Vendor Payment Reminders</span>
                  <span className="toggle-desc">Automatically emails vendors reminder notices when invoices approach due date or become overdue</span>
                </div>
              </label>

              <label className="toggle-item-row">
                <input 
                  type="checkbox" 
                  className="toggle-input"
                  checked={notifications.emailAlerts}
                  onChange={e => setNotifications({ ...notifications, emailAlerts: e.target.checked })}
                />
                <div className="toggle-content">
                  <span className="toggle-title">Invoice Approval & Rejection Notifications</span>
                  <span className="toggle-desc">Email managers when documents require authorization and alert uploaders upon approval or rejection</span>
                </div>
              </label>

              <label className="toggle-item-row">
                <input 
                  type="checkbox" 
                  className="toggle-input"
                  checked={notifications.autoApproval}
                  onChange={e => setNotifications({ ...notifications, autoApproval: e.target.checked })}
                />
                <div className="toggle-content">
                  <span className="toggle-title">High-Risk Fraud Sentinel Alerts</span>
                  <span className="toggle-desc">Instant urgent email alerts when anomalous spending patterns or duplicate invoices are detected</span>
                </div>
              </label>

              <label className="toggle-item-row">
                <input 
                  type="checkbox" 
                  className="toggle-input"
                  checked={notifications.bankDiscrepancy}
                  onChange={e => setNotifications({ ...notifications, bankDiscrepancy: e.target.checked })}
                />
                <div className="toggle-content">
                  <span className="toggle-title">Bank Reconciliation Discrepancy Alerts</span>
                  <span className="toggle-desc">Dispatches notifications whenever bank statement balances differ from general ledger totals</span>
                </div>
              </label>

              <label className="toggle-item-row">
                <input 
                  type="checkbox" 
                  className="toggle-input"
                  checked={notifications.dailyDigest}
                  onChange={e => setNotifications({ ...notifications, dailyDigest: e.target.checked })}
                />
                <div className="toggle-content">
                  <span className="toggle-title">Daily Operations Morning Digest</span>
                  <span className="toggle-desc">Summarizes OCR extractions, matching rates, and pending approval queues each morning</span>
                </div>
              </label>
            </div>
          </section>

          {/* 5. Security & Session Governance */}
          <section className="settings-card">
            <div className="settings-card-header">
              <h3 className="settings-card-title">
                <span className="settings-card-icon" style={{ backgroundColor: '#fef2f2', color: '#dc2626' }}>
                  <Shield size={18} />
                </span>
                Security & Session Governance
              </h3>
              <Badge variant="success">TLS 1.3</Badge>
            </div>

            <label className="toggle-item-row">
              <input 
                type="checkbox" 
                className="toggle-input"
                checked={security.mfa}
                onChange={e => setSecurity({ ...security, mfa: e.target.checked })}
              />
              <div className="toggle-content">
                <span className="toggle-title">Enforce Multi-Factor Authentication (MFA)</span>
                <span className="toggle-desc">Require all finance managers and approvers to authenticate with TOTP security codes</span>
              </div>
            </label>

            <div className="form-field">
              <label>Inactive Session Auto-Lock</label>
              <select 
                className="form-select"
                value={security.sessionTimeout}
                onChange={e => setSecurity({ ...security, sessionTimeout: e.target.value })}
              >
                <option value="15m">15 Minutes of Inactivity</option>
                <option value="30m">30 Minutes (Recommended)</option>
                <option value="1h">1 Hour</option>
                <option value="never">Never (Developer Sandbox)</option>
              </select>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.8rem' }}>
              <span style={{ color: '#64748b' }}>Immutable Audit Logging</span>
              <strong style={{ color: '#059669' }}>Enforced by Platform Policy</strong>
            </div>
          </section>

          {/* 6. Workspace Danger Zone */}
          <section className="settings-card danger-card">
            <div className="settings-card-header danger-header">
              <h3 className="settings-card-title">
                <span className="settings-card-icon" style={{ backgroundColor: '#fee2e2', color: '#b91c1c' }}>
                  <AlertTriangle size={18} />
                </span>
                Session & Cache Actions
              </h3>
            </div>

            <p style={{ margin: 0, fontSize: '0.8rem', color: '#7f1d1d' }}>
              Clear cached interface data or terminate all active authorization tokens on this workstation.
            </p>

            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <Button variant="secondary" onClick={handleClearCache}>
                <Trash2 size={14} style={{ marginRight: '0.35rem' }} /> Clear UI Cache
              </Button>
              <Button variant="danger" onClick={handleLogout}>
                <LogOut size={14} style={{ marginRight: '0.35rem' }} /> Log Out All Sessions
              </Button>
            </div>
          </section>

        </div>

      </div>
    </div>
  );
};
