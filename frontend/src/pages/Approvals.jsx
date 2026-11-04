import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { CheckSquare, ThumbsUp, ThumbsDown, ArrowRight, User, AlertTriangle } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Badge } from '../components/Badge/Badge';
import { Modal } from '../components/Modal/Modal';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Pagination } from '../components/Pagination/Pagination';
import { showToast } from '../components/Toast/Toast';
import './Approvals.css';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'delegated', label: 'Delegated' },
];

const riskColors = {
  low: { bg: 'rgba(34,197,94,0.1)', color: '#16a34a' },
  medium: { bg: 'rgba(245,158,11,0.1)', color: '#d97706' },
  high: { bg: 'rgba(239,68,68,0.1)', color: '#dc2626' },
  critical: { bg: 'rgba(124,58,237,0.1)', color: '#7c3aed' },
};

export const Approvals = () => {
  const [approvals, setApprovals] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedApproval, setSelectedApproval] = useState(null);
  const [modalMode, setModalMode] = useState(''); // 'approve' | 'reject' | 'delegate'
  const [decisionNote, setDecisionNote] = useState('');
  const [delegateEmail, setDelegateEmail] = useState('');
  const [isActing, setIsActing] = useState(false);

  const fetchApprovals = async (tab) => {
    try {
      setCurrentPage(1);
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const url = tab === 'all'
        ? 'http://localhost:8000/api/approvals'
        : `http://localhost:8000/api/approvals?status=${tab}`;
      const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
      if (!res.ok) {
        if (res.status === 404) { setApprovals([]); return; }
        throw new Error('Failed to fetch approvals');
      }
      const data = await res.json();
      setApprovals(data);
    } catch (err) {
      console.error(err);
      setError('Could not load approvals. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchApprovals(activeTab); }, [activeTab]);

  const openModal = (approval, mode) => {
    setSelectedApproval(approval);
    setModalMode(mode);
    setDecisionNote('');
    setDelegateEmail('');
  };

  const handleAction = async () => {
    if (!selectedApproval) return;
    setIsActing(true);
    try {
      const token = localStorage.getItem('token');
      let endpoint = `http://localhost:8000/api/approvals/${selectedApproval._id}/${modalMode}`;
      let body = { decisionNote };
      if (modalMode === 'delegate') body.delegateToEmail = delegateEmail;

      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Action failed');
      }

      const messages = { approve: 'Approved', reject: 'Rejected', delegate: 'Delegated' };
      showToast('success', `Approval ${messages[modalMode]}`, `"${selectedApproval.title}" has been ${messages[modalMode].toLowerCase()}.`);
      setSelectedApproval(null);
      fetchApprovals(activeTab);
    } catch (err) {
      showToast('error', 'Action Failed', err.message);
    } finally {
      setIsActing(false);
    }
  };

  const pendingCount = approvals.filter(a => a.status === 'pending').length;

  return (
    <div className="approvals-page">
      <header className="approvals-header">
        <div>
          <h1>Approvals Inbox
            {pendingCount > 0 && <span className="pending-badge">{pendingCount}</span>}
          </h1>
          <p>Review AI-generated recommendations and approve, reject, or delegate decisions</p>
        </div>
        <NavLink to="/escalations" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', backgroundColor: '#fffbeb', border: '1px solid #fde68a', color: '#b45309', padding: '0.45rem 0.9rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: 600, textDecoration: 'none' }}>
          <AlertTriangle size={15} color="#d97706" /> Escalations Center
        </NavLink>
      </header>

      {/* Tabs */}
      <div className="approvals-tabs">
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
        <div className="loading-state">Loading approvals...</div>
      ) : error ? (
        <div className="error-banner">{error}</div>
      ) : approvals.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No Approvals Required"
          description="Your inbox is clear. When invoices or expenses are flagged by the AI agent for human review, they will appear here."
        />
      ) : (
        <>
        <div className="approvals-list">
          {approvals.slice((currentPage - 1) * pageSize, currentPage * pageSize).map(approval => {
            const riskStyle = riskColors[approval.risk_level] || riskColors.low;
            return (
              <div key={approval._id} className={`approval-card ${approval.status === 'pending' ? 'pending' : ''}`}>
                <div className="approval-card-header">
                  <div className="approval-risk-dot" style={{ background: riskStyle.bg, color: riskStyle.color }}>
                    {approval.risk_level?.toUpperCase()}
                  </div>
                  <span className="approval-entity-type">{approval.entityType}</span>
                  <Badge variant={
                    approval.status === 'approved' ? 'success' :
                    approval.status === 'rejected' ? 'danger' :
                    approval.status === 'delegated' ? 'default' : 'warning'
                  }>{approval.status.charAt(0).toUpperCase() + approval.status.slice(1)}</Badge>
                </div>

                <h3 className="approval-title">{approval.title}</h3>

                {approval.reason && (
                  <p className="approval-reason">{approval.reason}</p>
                )}

                {approval.aiRecommendation && (
                  <div className="approval-ai-rec">
                    <span className="ai-label">AI Recommendation:</span> {approval.aiRecommendation}
                  </div>
                )}

                <div className="approval-footer">
                  <div className="approval-meta">
                    {approval.amount && (
                      <span className="approval-amount">₹{approval.amount.toFixed(2)}</span>
                    )}
                    <span className="approval-by">
                      <User size={13} />
                      {approval.requestedBy?.name || approval.requestedBy?.email || 'System'}
                    </span>
                    <span className="approval-date">
                      {new Date(approval.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  {approval.status === 'pending' && (
                    <div className="approval-actions">
                      <Button onClick={() => openModal(approval, 'approve')}>
                        <ThumbsUp size={14} style={{ marginRight: '0.4rem' }} />
                        Approve
                      </Button>
                      <Button variant="secondary" onClick={() => openModal(approval, 'reject')}>
                        <ThumbsDown size={14} style={{ marginRight: '0.4rem' }} />
                        Reject
                      </Button>
                      <Button variant="secondary" onClick={() => openModal(approval, 'delegate')}>
                        <ArrowRight size={14} style={{ marginRight: '0.4rem' }} />
                        Delegate
                      </Button>
                    </div>
                  )}
                  {approval.status !== 'pending' && approval.decisionNote && (
                    <p className="decision-note">"{approval.decisionNote}"</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <Pagination currentPage={currentPage} totalItems={approvals.length} pageSize={pageSize} onPageChange={setCurrentPage} itemLabel="approvals" className="standalone" />
      </>
      )}

      {/* Decision Modal */}
      <Modal
        isOpen={!!selectedApproval}
        onClose={() => setSelectedApproval(null)}
        title={
          modalMode === 'approve' ? '✅ Confirm Approval' :
          modalMode === 'reject' ? '❌ Confirm Rejection' :
          '↗️ Delegate Approval'
        }
      >
        {selectedApproval && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ background: 'var(--bg-subtle)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
              <p style={{ fontWeight: 600 }}>{selectedApproval.title}</p>
              {selectedApproval.amount && (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '0.25rem' }}>
                  Amount: <strong>₹{selectedApproval.amount.toFixed(2)}</strong>
                </p>
              )}
              {selectedApproval.aiRecommendation && (
                <p style={{ fontSize: '0.8rem', color: 'var(--brand-primary)', marginTop: '0.5rem', fontStyle: 'italic' }}>
                  AI: {selectedApproval.aiRecommendation}
                </p>
              )}
            </div>

            {modalMode === 'delegate' && (
              <div>
                <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.5rem', fontSize: '0.875rem' }}>
                  Delegate to (email address)
                </label>
                <input
                  type="email"
                  value={delegateEmail}
                  onChange={e => setDelegateEmail(e.target.value)}
                  placeholder="colleague@company.com"
                  style={{ width: '100%', padding: '0.625rem 1rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', fontFamily: 'inherit' }}
                />
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontWeight: 600, marginBottom: '0.5rem', fontSize: '0.875rem' }}>
                {modalMode === 'approve' ? 'Approval Note (optional)' : modalMode === 'reject' ? 'Rejection Reason *' : 'Note (optional)'}
              </label>
              <textarea
                value={decisionNote}
                onChange={e => setDecisionNote(e.target.value)}
                placeholder={
                  modalMode === 'approve' ? 'Add a note to the approval record...' :
                  modalMode === 'reject' ? 'Explain why this is being rejected...' :
                  'Add delegation context...'
                }
                rows={3}
                style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', resize: 'vertical', fontFamily: 'inherit' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <Button variant="secondary" onClick={() => setSelectedApproval(null)} disabled={isActing}>Cancel</Button>
              <Button
                onClick={handleAction}
                disabled={isActing || (modalMode === 'reject' && !decisionNote) || (modalMode === 'delegate' && !delegateEmail)}
              >
                {isActing ? 'Processing...' :
                  modalMode === 'approve' ? 'Confirm Approval' :
                  modalMode === 'reject' ? 'Confirm Rejection' :
                  'Confirm Delegation'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
