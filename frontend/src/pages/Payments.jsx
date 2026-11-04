import React, { useState, useEffect } from 'react';
import { Banknote, Send, CheckCircle2, AlertTriangle, Clock, XCircle, RefreshCw } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Badge } from '../components/Badge/Badge';
import { Modal } from '../components/Modal/Modal';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Pagination } from '../components/Pagination/Pagination';
import { showToast } from '../components/Toast/Toast';
import './Payments.css';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'disputed', label: 'Disputed' },
  { key: 'completed', label: 'Completed' },
];

const statusConfig = {
  upcoming: { icon: Clock, color: '#3b82f6', bg: 'rgba(59,130,246,0.1)', label: 'Upcoming' },
  due: { icon: AlertTriangle, color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', label: 'Due Today' },
  overdue: { icon: XCircle, color: '#ef4444', bg: 'rgba(239,68,68,0.1)', label: 'Overdue' },
  follow_up: { icon: RefreshCw, color: '#8b5cf6', bg: 'rgba(139,92,246,0.1)', label: 'Follow-up' },
  disputed: { icon: AlertTriangle, color: '#f97316', bg: 'rgba(249,115,22,0.1)', label: 'Disputed' },
  completed: { icon: CheckCircle2, color: '#22c55e', bg: 'rgba(34,197,94,0.1)', label: 'Completed' },
};

export const Payments = () => {
  const [payments, setPayments] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [followUpNote, setFollowUpNote] = useState('');
  const [testMailbox, setTestMailbox] = useState('');
  const [isActing, setIsActing] = useState(false);

  const fetchPayments = async (tab) => {
    try {
      setCurrentPage(1);
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const url = tab === 'all'
        ? 'http://localhost:8000/api/payments'
        : `http://localhost:8000/api/payments?status=${tab}`;

      const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
      if (!res.ok) {
        if (res.status === 404) { setPayments([]); return; }
        throw new Error('Failed to fetch payments');
      }
      const data = await res.json();
      setPayments(data);
    } catch (err) {
      console.error(err);
      setError('Could not load payments. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchPayments(activeTab); }, [activeTab]);

  useEffect(() => {
    const fetchEmailStatus = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch('http://localhost:8000/api/email/status', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          if (data.testMailbox) setTestMailbox(data.testMailbox);
        }
      } catch (e) {
        // non-fatal
      }
    };
    fetchEmailStatus();
  }, []);

  const handleOpenFollowUp = (payment) => {
    setSelectedPayment(payment);
    const initialEmail = payment.vendorEmail || testMailbox || `${payment.vendor.toLowerCase().replace(/[^a-z0-9]/g, '')}@example.com`;
    setVendorEmail(initialEmail);
    setFollowUpNote(payment.aiFollowUpRecommendation ? `Follow-up reminder: ${payment.aiFollowUpRecommendation}` : '');
  };

  const [vendorEmail, setVendorEmail] = useState('');

  const handleFollowUp = async (action) => {
    if (!selectedPayment) return;
    setIsActing(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/payments/${selectedPayment._id}/follow-up`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, note: followUpNote, recipientEmail: vendorEmail })
      });
      if (!res.ok) throw new Error('Follow-up action failed');
      const data = await res.json();
      
      if (action === 'reminder_sent') {
        const deliveredTo = data.emailDelivery?.to || vendorEmail || selectedPayment.vendor;
        showToast('success', 'Email Reminder Dispatched', `Automated payment reminder delivered to ${deliveredTo}.`);
      } else {
        const actionLabels = { contacted: 'Contacted', disputed: 'Marked Disputed', escalated: 'Escalated' };
        showToast('success', actionLabels[action] || 'Action Logged', `Follow-up recorded for ${selectedPayment.vendor}.`);
      }
      setSelectedPayment(null);
      setFollowUpNote('');
      setVendorEmail('');
      fetchPayments(activeTab);
    } catch (err) {
      showToast('error', 'Action Failed', err.message);
    } finally {
      setIsActing(false);
    }
  };

  const handleComplete = async (paymentId, vendor) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/payments/${paymentId}/complete`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to mark complete');
      showToast('success', 'Payment Completed', `Payment to ${vendor} marked as completed.`);
      fetchPayments(activeTab);
    } catch (err) {
      showToast('error', 'Action Failed', err.message);
    }
  };

  const getDaysUntilDue = (dueDate) => {
    const diff = new Date(dueDate) - new Date();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="payments-page">
      <header className="payments-header">
        <div>
          <h1>Payments</h1>
          <p>Track outgoing payments and manage follow-up actions</p>
        </div>
      </header>

      {/* Summary Stats */}
      <div className="payments-stats">
        {Object.entries(statusConfig).filter(([k]) => k !== 'follow_up').map(([key, cfg]) => {
          const count = payments.filter(p => p.status === key).length;
          const Icon = cfg.icon;
          return (
            <div key={key} className="stat-chip" style={{ backgroundColor: cfg.bg }}>
              <Icon size={16} color={cfg.color} />
              <span style={{ color: cfg.color, fontWeight: 600 }}>{count}</span>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{cfg.label}</span>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div className="payments-tabs">
        {TABS.map(tab => (
          <button
            key={tab.key}
            className={`tab-btn ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="loading-state">Loading payments...</div>
      ) : error ? (
        <div className="error-banner">{error}</div>
      ) : payments.length === 0 ? (
        <EmptyState
          icon={Banknote}
          title="No Payments Found"
          description="Approve invoices to automatically schedule payments here. The AI Payment Follow-up Agent will monitor and flag overdue items."
        />
      ) : (
        <>
        <div className="payments-list">
          {payments.slice((currentPage - 1) * pageSize, currentPage * pageSize).map(payment => {
            const cfg = statusConfig[payment.status] || statusConfig.upcoming;
            const Icon = cfg.icon;
            const daysLeft = getDaysUntilDue(payment.dueDate);
            return (
              <div key={payment._id} className="payment-card">
                <div className="payment-card-left">
                  <div className="payment-status-icon" style={{ backgroundColor: cfg.bg }}>
                    <Icon size={22} color={cfg.color} />
                  </div>
                  <div>
                    <h3 className="payment-vendor">{payment.vendor}</h3>
                    <p className="payment-meta">
                      Due: {new Date(payment.dueDate).toLocaleDateString()} &nbsp;·&nbsp;
                      {daysLeft > 0 ? `${daysLeft} days left` : daysLeft === 0 ? 'Due today' : `${Math.abs(daysLeft)} days overdue`}
                    </p>
                    {payment.aiFollowUpRecommendation && (
                      <p className="ai-suggestion">
                        <span className="ai-label">AI:</span> {payment.aiFollowUpRecommendation}
                      </p>
                    )}
                  </div>
                </div>
                <div className="payment-card-right">
                  <span className="payment-amount">₹{payment.amount?.toFixed(2)}</span>
                  <Badge variant={payment.status === 'overdue' ? 'danger' : payment.status === 'completed' ? 'success' : payment.status === 'disputed' ? 'warning' : 'default'}>
                    {cfg.label}
                  </Badge>
                  <div className="payment-actions">
                    {payment.status !== 'completed' && (
                      <>
                        <Button variant="secondary" onClick={() => handleOpenFollowUp(payment)}>
                          <Send size={14} style={{ marginRight: '0.4rem' }} />
                          Follow Up
                        </Button>
                        <Button onClick={() => handleComplete(payment._id, payment.vendor)}>
                          <CheckCircle2 size={14} style={{ marginRight: '0.4rem' }} />
                          Mark Paid
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <Pagination currentPage={currentPage} totalItems={payments.length} pageSize={pageSize} onPageChange={setCurrentPage} itemLabel="payments" className="standalone" />
      </>
      )}

      {/* Follow-up Modal */}
      <Modal isOpen={!!selectedPayment} onClose={() => setSelectedPayment(null)} title={`Follow-up: ${selectedPayment?.vendor}`}>
        {selectedPayment && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ background: 'var(--bg-subtle)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
              <p style={{ fontWeight: 600, marginBottom: '0.25rem' }}>{selectedPayment.vendor}</p>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                Amount: <strong>₹{selectedPayment.amount?.toFixed(2)}</strong> &nbsp;·&nbsp;
                Due: <strong>{new Date(selectedPayment.dueDate).toLocaleDateString()}</strong>
              </p>
              {selectedPayment.aiFollowUpRecommendation && (
                <p style={{ fontSize: '0.8rem', color: 'var(--brand-primary)', marginTop: '0.5rem', fontStyle: 'italic' }}>
                  AI Suggestion: {selectedPayment.aiFollowUpRecommendation}
                </p>
              )}
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <label style={{ fontWeight: 600, fontSize: '0.875rem' }}>Vendor Notification Email</label>
                {testMailbox && (
                  <button
                    type="button"
                    onClick={() => setVendorEmail(testMailbox)}
                    style={{ background: 'none', border: 'none', color: '#0a3a74', cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600, textDecoration: 'underline' }}
                  >
                    Use Testing Mailbox
                  </button>
                )}
              </div>
              <input
                type="email"
                value={vendorEmail}
                onChange={e => setVendorEmail(e.target.value)}
                placeholder="accounts@vendor.com"
                style={{ width: '100%', padding: '0.65rem 0.75rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', fontFamily: 'inherit', boxSizing: 'border-box' }}
              />
              {testMailbox && (
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.35rem', marginBottom: 0 }}>
                  Testing Mailbox Active: <strong>{testMailbox}</strong>
                </p>
              )}
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.5rem', fontSize: '0.875rem' }}>Note & Custom Message (optional)</label>
              <textarea
                value={followUpNote}
                onChange={e => setFollowUpNote(e.target.value)}
                placeholder="Add context or custom note to include in the email reminder..."
                rows={3}
                style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', resize: 'vertical', fontFamily: 'inherit', boxSizing: 'border-box' }}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <Button onClick={() => handleFollowUp('reminder_sent')} disabled={isActing}>Send Reminder</Button>
              <Button onClick={() => handleFollowUp('contacted')} disabled={isActing} variant="secondary">Mark Contacted</Button>
              <Button onClick={() => handleFollowUp('disputed')} disabled={isActing} variant="secondary">Mark Disputed</Button>
              <Button onClick={() => handleFollowUp('escalated')} disabled={isActing} variant="secondary">Escalate</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
