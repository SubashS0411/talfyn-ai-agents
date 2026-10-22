import React, { useState, useEffect } from 'react';
import { Bell, Shield, User, LogOut } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Input } from '../components/Input/Input';
import { showToast } from '../components/Toast/Toast';

export const Settings = () => {
  const [profile, setProfile] = useState({ name: '', email: '' });
  const [notifications, setNotifications] = useState({
    emailAlerts: true,
    autoApproval: true,
    dailyDigest: false
  });
  const [security, setSecurity] = useState({
    mfa: false
  });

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

      {/* Notifications Section */}
      <section style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem', marginBottom: '1.25rem' }}>
          <Bell size={18} color="var(--brand-primary)" /> Notification Preferences
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={notifications.emailAlerts} onChange={e => setNotifications({...notifications, emailAlerts: e.target.checked})} style={{ width: '1rem', height: '1rem', accentColor: 'var(--brand-primary)' }} />
            <span style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>Email Alerts on Policy Violations</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={notifications.autoApproval} onChange={e => setNotifications({...notifications, autoApproval: e.target.checked})} style={{ width: '1rem', height: '1rem', accentColor: 'var(--brand-primary)' }} />
            <span style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>Notify employees upon auto-approval</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={notifications.dailyDigest} onChange={e => setNotifications({...notifications, dailyDigest: e.target.checked})} style={{ width: '1rem', height: '1rem', accentColor: 'var(--brand-primary)' }} />
            <span style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>Receive Daily AI Processing Digest</span>
          </label>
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
