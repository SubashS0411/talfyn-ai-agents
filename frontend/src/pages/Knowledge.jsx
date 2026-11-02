import React, { useState, useEffect } from 'react';
import { 
  BookOpen, Plus, Trash2, FileText, AlertCircle, 
  Pause, Play, StopCircle, HeartHandshake, ShieldCheck, CheckCircle2 
} from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Badge } from '../components/Badge/Badge';
import { Modal } from '../components/Modal/Modal';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { showToast } from '../components/Toast/Toast';
import './Knowledge.css';

export const Knowledge = () => {
  const [policies, setPolicies] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'rules' | 'benefits'
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formMode, setFormMode] = useState('rule'); // 'rule' | 'benefit'
  const [newPolicyName, setNewPolicyName] = useState('');
  const [newPolicyContent, setNewPolicyContent] = useState('');
  const [newCategory, setNewCategory] = useState('Expense Policy');
  const [newAllowance, setNewAllowance] = useState('25000');
  const [newFrequency, setNewFrequency] = useState('Annual');
  const [newCoverage, setNewCoverage] = useState('');
  const [newEligibility, setNewEligibility] = useState('All full-time company employees');
  const [newClaimProcess, setNewClaimProcess] = useState('Submit receipt under Employee Benefits category');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchPolicies = async () => {
    try {
      setIsLoading(true);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/knowledge', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setPolicies(data);
      }
    } catch (err) {
      showToast('error', 'Failed to fetch policies');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPolicies();
  }, []);

  const handleCreatePolicy = async (e, forceOverride = false) => {
    if (e) e.preventDefault();
    if (!newPolicyName.trim() || !newPolicyContent.trim()) {
      showToast('error', 'Name and description/content are required');
      return;
    }

    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const isBenefit = formMode === 'benefit';

      const payload = {
        name: newPolicyName,
        content: newPolicyContent,
        category: isBenefit ? 'Benefits Plan' : newCategory,
        isBenefitPlan: isBenefit,
        status: 'active',
        force: forceOverride,
        benefitDetails: isBenefit ? {
          planCode: `BEN-${newPolicyName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase()}`,
          allowance: Number(newAllowance) || 25000,
          frequency: newFrequency,
          coverage: newCoverage || newPolicyContent,
          eligibility: newEligibility,
          claimProcess: newClaimProcess
        } : undefined
      };

      const res = await fetch('http://localhost:8000/api/knowledge', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        showToast(
          'success', 
          isBenefit ? 'Benefit Plan Created' : 'Compliance Rule Created', 
          isBenefit ? `"${newPolicyName}" is now available in the Expenses benefits dropdown.` : 'The AI will now enforce this rule.'
        );
        setIsModalOpen(false);
        resetForm();
        fetchPolicies();
      } else if (res.status === 409) {
        const conflictData = await res.json();
        if (window.confirm(`AI CONFLICT DETECTED!\n\n${conflictData.conflict_reason}\n\nDo you want to override and save anyway?`)) {
          handleCreatePolicy(null, true);
        }
      } else {
        const data = await res.json();
        throw new Error(data.error || 'Failed to save policy');
      }
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch(`http://localhost:8000/api/knowledge/${id}/status`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to update rule status');
      }

      const statusLabels = {
        active: 'Rule Activated',
        paused: 'Rule Temporarily Paused',
        stopped: 'Rule Stopped'
      };
      showToast('success', statusLabels[newStatus] || 'Status Updated', `Rule status has been set to ${newStatus}.`);
      fetchPolicies();
    } catch (err) {
      showToast('error', 'Status Update Failed', err.message);
    }
  };

  const handleDelete = async (id, name, isBenefitPlan) => {
    const confirmMsg = isBenefitPlan
      ? `Remove "${name}" from the employee benefits dropdown? Employees will no longer see this plan in the Expenses section.`
      : `Are you sure you want to delete "${name}"? The AI will no longer enforce it.`;

    if (!window.confirm(confirmMsg)) return;
    
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch(`http://localhost:8000/api/knowledge/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (res.ok) {
        showToast('success', isBenefitPlan ? 'Plan Removed from Dropdown' : 'Policy Deleted');
        fetchPolicies();
      } else {
        throw new Error('Failed to delete policy');
      }
    } catch (err) {
      showToast('error', err.message);
    }
  };

  const resetForm = () => {
    setNewPolicyName('');
    setNewPolicyContent('');
    setNewCategory('Expense Policy');
    setNewAllowance('25000');
    setNewFrequency('Annual');
    setNewCoverage('');
    setNewEligibility('All full-time company employees');
    setNewClaimProcess('Submit receipt under Employee Benefits category');
  };

  const filteredPolicies = policies.filter(p => {
    if (filterTab === 'rules') return !p.isBenefitPlan && p.category !== 'Benefits Plan';
    if (filterTab === 'benefits') return p.isBenefitPlan || p.category === 'Benefits Plan';
    return true;
  });

  const getStatusBadge = (status = 'active') => {
    switch (status) {
      case 'active':
        return <Badge variant="success">🟢 Active</Badge>;
      case 'paused':
        return <Badge variant="warning">🟡 Temporarily Paused</Badge>;
      case 'stopped':
        return <Badge variant="danger">🔴 Stopped</Badge>;
      default:
        return <Badge variant="default">{status}</Badge>;
    }
  };

  return (
    <div className="knowledge-page">
      <header className="knowledge-header">
        <div>
          <h1>Knowledge & Policies</h1>
          <p>Configure corporate financial rules, temporarily pause or stop enforcement, and manage employee benefits plans shown in the Expenses dropdown.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Button 
            variant="secondary"
            onClick={() => {
              setFormMode('benefit');
              resetForm();
              setIsModalOpen(true);
            }}
          >
            <HeartHandshake size={16} style={{ marginRight: '0.4rem' }} /> Add Benefit Plan (Dropdown Option)
          </Button>
          <Button 
            onClick={() => {
              setFormMode('rule');
              resetForm();
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} style={{ marginRight: '0.4rem' }} /> Add AI Compliance Rule
          </Button>
        </div>
      </header>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.75rem' }}>
        {[
          { id: 'all', label: `All Items (${policies.length})` },
          { id: 'rules', label: `Compliance Rules (${policies.filter(p => !p.isBenefitPlan && p.category !== 'Benefits Plan').length})` },
          { id: 'benefits', label: `Employee Benefits Dropdown (${policies.filter(p => p.isBenefitPlan || p.category === 'Benefits Plan').length})` }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setFilterTab(tab.id)}
            style={{
              padding: '0.4rem 0.85rem',
              borderRadius: '20px',
              border: '1px solid',
              borderColor: filterTab === tab.id ? 'var(--brand-primary)' : 'var(--border-color)',
              backgroundColor: filterTab === tab.id ? 'var(--brand-primary)' : '#fff',
              color: filterTab === tab.id ? '#fff' : 'var(--text-secondary)',
              fontSize: '0.85rem',
              fontWeight: filterTab === tab.id ? 600 : 400,
              cursor: 'pointer'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="loading-state">Loading policies and benefits plans...</div>
      ) : filteredPolicies.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No Items Found"
          description={filterTab === 'benefits' ? "No employee benefit plans configured yet. Add a benefit plan to populate the Expenses dropdown." : "Add AI rules or benefit plans to guide automated approvals."}
          action={{
            label: filterTab === 'benefits' ? 'Add First Benefit Plan' : 'Add First Rule',
            onClick: () => {
              setFormMode(filterTab === 'benefits' ? 'benefit' : 'rule');
              setIsModalOpen(true);
            }
          }}
        />
      ) : (
        <div className="policies-grid">
          {filteredPolicies.map(policy => {
            const isBenefit = policy.isBenefitPlan || policy.category === 'Benefits Plan';
            const status = policy.status || (policy.isActive ? 'active' : 'stopped');

            return (
              <div 
                key={policy._id} 
                className="policy-card"
                style={{
                  borderLeft: `4px solid ${status === 'active' ? '#10b981' : status === 'paused' ? '#f59e0b' : '#ef4444'}`
                }}
              >
                <div className="policy-card-header">
                  <div className="policy-title-wrap" style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {isBenefit ? (
                        <HeartHandshake size={18} color="var(--brand-primary)" />
                      ) : (
                        <FileText size={18} className="policy-icon" />
                      )}
                      <h3 style={{ fontSize: '1rem', fontWeight: 600, margin: 0 }}>{policy.name}</h3>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', marginTop: '2px', flexWrap: 'wrap' }}>
                      {getStatusBadge(status)}
                      {isBenefit && (
                        <span style={{ fontSize: '0.72rem', backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '1px 6px', borderRadius: '4px', fontWeight: 600 }}>
                          🏷️ Expenses Dropdown
                        </span>
                      )}
                    </div>
                  </div>
                  <button 
                    onClick={() => handleDelete(policy._id, policy.name, isBenefit)} 
                    className="delete-policy-btn" 
                    title={isBenefit ? "Remove from Expenses Dropdown" : "Delete Policy"}
                    style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                <div className="policy-card-body" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <p style={{ margin: 0, fontSize: '0.875rem', color: '#334155', lineHeight: 1.5 }}>
                    {policy.content}
                  </p>

                  {isBenefit && policy.benefitDetails && (
                    <div style={{ backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.8rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <span style={{ color: '#64748b' }}>Allowance Cap:</span>
                        <strong style={{ color: '#0f172a' }}>₹{Number(policy.benefitDetails.allowance || 0).toLocaleString('en-IN')} ({policy.benefitDetails.frequency || 'Annual'})</strong>
                      </div>
                      {policy.benefitDetails.eligibility && (
                        <div style={{ color: '#475569', fontSize: '0.75rem', marginTop: '4px' }}>
                          <strong>Eligibility:</strong> {policy.benefitDetails.eligibility}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Pause / Stop / Activate Status Controls */}
                  <div style={{ display: 'flex', gap: '6px', marginTop: 'auto', paddingTop: '0.5rem', borderTop: '1px solid #f1f5f9' }}>
                    {status === 'active' && (
                      <>
                        <button
                          onClick={() => handleStatusChange(policy._id, 'paused')}
                          style={{
                            background: '#fffbeb',
                            border: '1px solid #fde68a',
                            color: '#b45309',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '0.75rem',
                            fontWeight: 500,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                          title="Temporarily pause enforcement without deleting"
                        >
                          <Pause size={12} /> Pause
                        </button>
                        <button
                          onClick={() => handleStatusChange(policy._id, 'stopped')}
                          style={{
                            background: '#fef2f2',
                            border: '1px solid #fecaca',
                            color: '#b91c1c',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '0.75rem',
                            fontWeight: 500,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                          title="Stop and decommission this rule"
                        >
                          <StopCircle size={12} /> Stop
                        </button>
                      </>
                    )}

                    {status === 'paused' && (
                      <>
                        <button
                          onClick={() => handleStatusChange(policy._id, 'active')}
                          style={{
                            background: '#ecfdf5',
                            border: '1px solid #a7f3d0',
                            color: '#047857',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                          title="Resume rule enforcement"
                        >
                          <Play size={12} /> Resume
                        </button>
                        <button
                          onClick={() => handleStatusChange(policy._id, 'stopped')}
                          style={{
                            background: '#fef2f2',
                            border: '1px solid #fecaca',
                            color: '#b91c1c',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '0.75rem',
                            fontWeight: 500,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <StopCircle size={12} /> Stop
                        </button>
                      </>
                    )}

                    {status === 'stopped' && (
                      <button
                        onClick={() => handleStatusChange(policy._id, 'active')}
                        style={{
                          background: '#ecfdf5',
                          border: '1px solid #a7f3d0',
                          color: '#047857',
                          padding: '4px 10px',
                          borderRadius: '4px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                        title="Reactivate this rule"
                      >
                        <Play size={12} /> Reactivate
                      </button>
                    )}
                  </div>
                </div>

                <div className="policy-card-footer" style={{ padding: '0.75rem 1rem', fontSize: '0.75rem', color: '#94a3b8' }}>
                  Added {new Date(policy.createdAt).toLocaleDateString()}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE MODAL */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={formMode === 'benefit' ? "Add Benefit Plan to Expenses Dropdown" : "Add AI Compliance Rule"}
        maxWidth="600px"
      >
        <form onSubmit={handleCreatePolicy} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Mode Switcher */}
          <div style={{ display: 'flex', gap: '0.5rem', backgroundColor: '#f1f5f9', padding: '4px', borderRadius: '8px' }}>
            <button
              type="button"
              onClick={() => setFormMode('rule')}
              style={{
                flex: 1,
                padding: '0.4rem',
                border: 'none',
                borderRadius: '6px',
                background: formMode === 'rule' ? '#fff' : 'transparent',
                fontWeight: formMode === 'rule' ? 600 : 400,
                color: formMode === 'rule' ? 'var(--brand-primary)' : '#64748b',
                cursor: 'pointer',
                boxShadow: formMode === 'rule' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              Compliance Rule
            </button>
            <button
              type="button"
              onClick={() => setFormMode('benefit')}
              style={{
                flex: 1,
                padding: '0.4rem',
                border: 'none',
                borderRadius: '6px',
                background: formMode === 'benefit' ? '#fff' : 'transparent',
                fontWeight: formMode === 'benefit' ? 600 : 400,
                color: formMode === 'benefit' ? 'var(--brand-primary)' : '#64748b',
                cursor: 'pointer',
                boxShadow: formMode === 'benefit' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              🏷️ Benefit Plan (Expenses Dropdown)
            </button>
          </div>

          <div>
            <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.25rem' }}>
              {formMode === 'benefit' ? 'Benefit Plan Name' : 'Rule Name'}
            </label>
            <input 
              type="text" 
              placeholder={formMode === 'benefit' ? 'e.g. Health & Wellness Medical Shield' : 'e.g. Travel Policy - Hotel Nightly Limit'}
              value={newPolicyName}
              onChange={e => setNewPolicyName(e.target.value)}
              required
              style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '0.875rem' }}
            />
          </div>

          {formMode === 'benefit' ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                    Reimbursement Allowance (₹)
                  </label>
                  <input
                    type="number"
                    value={newAllowance}
                    onChange={e => setNewAllowance(e.target.value)}
                    placeholder="25000"
                    required
                    style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '0.875rem' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                    Frequency Cap
                  </label>
                  <select
                    value={newFrequency}
                    onChange={e => setNewFrequency(e.target.value)}
                    style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '0.875rem', backgroundColor: '#fff' }}
                  >
                    <option value="Annual">Annual (Per Year)</option>
                    <option value="Monthly">Monthly</option>
                    <option value="One-time">One-time Reimbursement</option>
                    <option value="Per Claim">Per Claim</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                  Benefit Plan Description & Coverage Details
                </label>
                <textarea 
                  placeholder="Detail the exact medical, wellness, travel or equipment expenses covered under this plan..." 
                  value={newPolicyContent}
                  onChange={e => setNewPolicyContent(e.target.value)}
                  rows={3}
                  required
                  style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '0.875rem', fontFamily: 'inherit' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                  Employee Eligibility Requirements
                </label>
                <input 
                  type="text" 
                  value={newEligibility}
                  onChange={e => setNewEligibility(e.target.value)}
                  placeholder="e.g. All full-time employees immediately upon joining"
                  style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '0.875rem' }}
                />
              </div>
            </>
          ) : (
            <div>
              <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                Rule Definition (AI Context)
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: '#64748b', marginBottom: '6px' }}>
                <AlertCircle size={14} />
                <span>Write clearly as if instructing a human auditor. AI strictly evaluates claims against this rule.</span>
              </div>
              <textarea 
                placeholder="e.g. Employees are allowed to spend a maximum of ₹5,000 per night on hotels. Any amount above this must be escalated to the finance manager." 
                value={newPolicyContent}
                onChange={e => setNewPolicyContent(e.target.value)}
                rows={5}
                required
                style={{ width: '100%', padding: '0.6rem 0.75rem', border: '1px solid var(--border-color)', borderRadius: '6px', fontSize: '0.875rem', fontFamily: 'inherit' }}
              />
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem' }}>
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : formMode === 'benefit' ? 'Add to Dropdown' : 'Save Rule'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
