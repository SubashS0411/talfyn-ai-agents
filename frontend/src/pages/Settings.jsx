import React, { useState, useEffect } from 'react';
import { Bell, Shield, User, LogOut, Mail, Send } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Input } from '../components/Input/Input';
import { showToast } from '../components/Toast/Toast';

export const Settings = () => {
  const [profile, setProfile] = useState({ name: '', email: '' });
  const [notifications, setNotifications] = useState({
    emailAlerts: true,
    autoApproval: true,
    dailyDigest: false,
    paymentReminders: true
  });
  const [security, setSecurity] = useState({
    mfa: false
  });
  const [isSendingTestEmail, setIsSendingTestEmail] = useState(false);

  useEffect(() => {
    // Fetch real user profile from JWT token
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      if (token) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setProfile({ name: payload.name || '', email: payload.email || '' });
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

      showToast('success', 'Email Delivered', `Test email dispatched to ${profile.email || 'your account'}!`);
      if (data.details?.previewUrl) {
        console.log('Sandbox Email Preview URL:', data.details.previewUrl);
      }
    } catch (err) {
      showToast('error', 'Email Delivery Failed', err.message);
    } finally {
      setIsSendingTestEmail(false);
    }
  };

  const handleSave = () => {
    showToast('success', 'Settings Saved', 'Your preferences have been successfully updated.');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('talfyn_token');
    window.location.href = '/login';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', maxWidth: '800px', paddingBottom: '2rem' }}>
      <header>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Settings & Preferences</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Manage your personal account and company-wide configurations</p>
      </header>
      
      {/* Profile Section */}
      <section style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', marginBottom: '1.25rem' }}>
          <User size={18} color="var(--brand-primary)" /> Profile Details
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Input label="Full Name" value={profile.name} onChange={e => setProfile({...profile, name: e.target.value})} />
          <Input label="Email Address" value={profile.email} disabled />
        </div>
      </section>

      {/* Automated Email Notifications Engine */}
      <section style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, margin: 0 }}>
            <Mail size={18} color="var(--brand-primary)" /> Automated Email Engine & Notifications
          </h3>
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#065f46', backgroundColor: '#d1fae5', padding: '0.2rem 0.6rem', borderRadius: '9999px', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10b981' }}></span>
            Active Dispatcher
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--bg-subtle)', padding: '1rem', borderRadius: 'var(--radius-md)', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <p style={{ margin: 0, fontWeight: 600, fontSize: '0.9rem' }}>Test Automated Email Delivery</p>
              <p style={{ margin: '0.2rem 0 0 0', color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                Sends a live verification email to <strong>{profile.email || 'your address'}</strong>
              </p>
            </div>
            <Button 
              variant="secondary" 
              onClick={handleSendTestEmail} 
              disabled={isSendingTestEmail}
            >
              <Send size={14} style={{ marginRight: '0.4rem' }} />
              {isSendingTestEmail ? 'Dispatching...' : 'Send Test Email'}
            </Button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={notifications.paymentReminders !== false} onChange={e => setNotifications({...notifications, paymentReminders: e.target.checked})} style={{ width: '1rem', height: '1rem', accentColor: 'var(--brand-primary)' }} />
              <div>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-primary)', display: 'block', fontWeight: 500 }}>Automated Vendor Payment Reminders</span>
                <span style={{ fontSize: '0.775rem', color: 'var(--text-secondary)' }}>Automatically email vendors reminder notices when invoices approach due date or become overdue</span>
              </div>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={notifications.emailAlerts} onChange={e => setNotifications({...notifications, emailAlerts: e.target.checked})} style={{ width: '1rem', height: '1rem', accentColor: 'var(--brand-primary)' }} />
              <div>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-primary)', display: 'block', fontWeight: 500 }}>Invoice Approval & Rejection Notifications</span>
                <span style={{ fontSize: '0.775rem', color: 'var(--text-secondary)' }}>Email managers when invoices require authorization and alert uploaders upon approval or rejection</span>
              </div>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={notifications.autoApproval} onChange={e => setNotifications({...notifications, autoApproval: e.target.checked})} style={{ width: '1rem', height: '1rem', accentColor: 'var(--brand-primary)' }} />
              <div>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-primary)', display: 'block', fontWeight: 500 }}>High-Risk Fraud Sentinel Alerts</span>
                <span style={{ fontSize: '0.775rem', color: 'var(--text-secondary)' }}>Instant urgent email alerts when anomalous spending patterns or duplicate invoices are detected</span>
              </div>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={notifications.dailyDigest} onChange={e => setNotifications({...notifications, dailyDigest: e.target.checked})} style={{ width: '1rem', height: '1rem', accentColor: 'var(--brand-primary)' }} />
              <div>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-primary)', display: 'block', fontWeight: 500 }}>Daily Financial Operations Digest</span>
                <span style={{ fontSize: '0.775rem', color: 'var(--text-secondary)' }}>Receive a daily morning report summarizing OCR extractions, matching rates, and pending queues</span>
              </div>
            </label>
          </div>
        </div>
      </section>

      {/* Security Section */}
      <section style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', marginBottom: '1.25rem' }}>
          <Shield size={18} color="var(--brand-primary)" /> Security & Access
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={security.mfa} onChange={e => setSecurity({...security, mfa: e.target.checked})} style={{ width: '1rem', height: '1rem', accentColor: 'var(--brand-primary)' }} />
            <div>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-primary)', display: 'block', fontWeight: 500 }}>Require Multi-Factor Authentication (MFA)</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Force all users in your company to use MFA.</span>
            </div>
          </label>
          
          <Button variant="danger" onClick={handleLogout} style={{ alignSelf: 'flex-start' }}>
            <LogOut size={16} style={{ marginRight: '0.4rem' }} /> Log Out
          </Button>
        </div>
      </section>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
        <Button onClick={handleSave} size="lg">Save All Preferences</Button>
      </div>
    </div>
  );
};
