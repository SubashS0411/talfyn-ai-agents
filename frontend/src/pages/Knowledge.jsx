import React, { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, 
  Plus, 
  Trash2, 
  FileText, 
  Pause, 
  Play, 
  StopCircle, 
  HeartHandshake, 
  ShieldCheck, 
  Search, 
  Edit3, 
  Sparkles, 
  Tag, 
  RefreshCw, 
  DollarSign, 
  Layers, 
  CheckCircle2, 
  Building,
  HelpCircle
} from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Badge } from '../components/Badge/Badge';
import { Modal } from '../components/Modal/Modal';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { showToast } from '../components/Toast/Toast';
import './Knowledge.css';

const CORPORATE_TEMPLATES = [
  {
    name: 'Corporate Hotel & Lodging Cap Policy',
    content: 'Hotel room accommodations for corporate travel are capped at ₹6,000 per night for tier-1 cities (Mumbai, Bengaluru, Delhi NCR) and ₹4,000 for tier-2 cities. Requires itemized commercial tax invoice.',
    category: 'Expense Policy',
    isBenefit: false
  },
  {
    name: 'Client Meal & Dining Per Diem Limit',
    content: 'Client business meal reimbursements are allowed up to ₹1,500 per person per day. Alcohol expenses must have prior written approval from the business unit VP.',
    category: 'Expense Policy',
    isBenefit: false
  },
  {
    name: 'Software SaaS Subscription Threshold',
    content: 'Single or multi-seat software licenses, cloud developer tools, and SaaS tools exceeding ₹15,000 annually require explicit approval from the Technology Lead.',
    category: 'Expense Policy',
    isBenefit: false
  },
  {
    name: 'Employee Health & Wellness Allowance',
    content: 'Annual reimbursement for gym memberships, preventive health checks, mental wellness sessions, and dental care up to ₹25,000 per financial year.',
    category: 'Benefits Plan',
    isBenefit: true,
    allowance: 25000,
    frequency: 'Annual'
  }
];

export const Knowledge = () => {
  const [policies, setPolicies] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'rules' | 'benefits'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'paused' | 'stopped'
  const [searchQuery, setSearchQuery] = useState('');
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPolicyId, setEditingPolicyId] = useState(null);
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

  const handleOpenCreateModal = (mode = 'rule') => {
    setEditingPolicyId(null);
    setFormMode(mode);
    resetForm();
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (policy) => {
    setEditingPolicyId(policy._id);
    const isBenefit = policy.isBenefitPlan || policy.category === 'Benefits Plan';
    setFormMode(isBenefit ? 'benefit' : 'rule');
    setNewPolicyName(policy.name || '');
    setNewPolicyContent(policy.content || '');
    setNewCategory(policy.category || 'Expense Policy');
    if (policy.benefitDetails) {
      setNewAllowance(String(policy.benefitDetails.allowance || 25000));
      setNewFrequency(policy.benefitDetails.frequency || 'Annual');
      setNewCoverage(policy.benefitDetails.coverage || '');
      setNewEligibility(policy.benefitDetails.eligibility || 'All full-time company employees');
      setNewClaimProcess(policy.benefitDetails.claimProcess || '');
    }
    setIsModalOpen(true);
  };

  const handleSavePolicy = async (e, forceOverride = false) => {
    if (e) e.preventDefault();
    if (!newPolicyName.trim() || !newPolicyContent.trim()) {
      showToast('error', 'Name and content description are required');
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

      const url = editingPolicyId 
        ? `http://localhost:8000/api/knowledge/${editingPolicyId}`
        : 'http://localhost:8000/api/knowledge';

      const method = editingPolicyId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        showToast(
          'success', 
          editingPolicyId ? 'Policy Updated' : (isBenefit ? 'Benefit Plan Created' : 'Compliance Rule Active'),
          `"${newPolicyName}" is active and enforced by Talfyn AI.`
        );
        setIsModalOpen(false);
        resetForm();
        fetchPolicies();
      } else if (res.status === 409) {
        const conflictData = await res.json();
        if (window.confirm(`AI CONFLICT DETECTED!\n\n${conflictData.conflict_reason}\n\nDo you want to override and save anyway?`)) {
          handleSavePolicy(null, true);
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

  const handleAdoptTemplate = (tpl) => {
    setEditingPolicyId(null);
    setFormMode(tpl.isBenefit ? 'benefit' : 'rule');
    setNewPolicyName(tpl.name);
    setNewPolicyContent(tpl.content);
    setNewCategory(tpl.category);
    if (tpl.isBenefit) {
      setNewAllowance(String(tpl.allowance || 25000));
      setNewFrequency(tpl.frequency || 'Annual');
      setNewCoverage(tpl.content);
    }
    setIsModalOpen(true);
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

      showToast('success', 'Status Updated', `Rule status has been set to ${newStatus}.`);
      fetchPolicies();
    } catch (err) {
      showToast('error', 'Status Update Failed', err.message);
    }
  };

  const handleDelete = async (id, name, isBenefitPlan) => {
    const confirmMsg = isBenefitPlan
      ? `Remove "${name}" from the employee benefits dropdown?`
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
    setEditingPolicyId(null);
    setNewPolicyName('');
    setNewPolicyContent('');
    setNewCategory('Expense Policy');
    setNewAllowance('25000');
    setNewFrequency('Annual');
    setNewCoverage('');
    setNewEligibility('All full-time company employees');
    setNewClaimProcess('Submit receipt under Employee Benefits category');
  };

  // Filtered Policies
  const filteredPolicies = useMemo(() => {
    return policies.filter(p => {
      const isBenefit = p.isBenefitPlan || p.category === 'Benefits Plan';
      const status = p.status || (p.isActive ? 'active' : 'stopped');

      // Tab filter
      if (filterTab === 'rules' && isBenefit) return false;
      if (filterTab === 'benefits' && !isBenefit) return false;

      // Status filter
      if (statusFilter !== 'all' && status !== statusFilter) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = p.name?.toLowerCase().includes(q);
        const matchContent = p.content?.toLowerCase().includes(q);
        const matchCat = p.category?.toLowerCase().includes(q);
        const matchCode = p.benefitDetails?.planCode?.toLowerCase().includes(q);
        return matchName || matchContent || matchCat || matchCode;
      }

      return true;
    });
  }, [policies, filterTab, statusFilter, searchQuery]);

  // Counts
  const totalCount = policies.length;
  const rulesCount = policies.filter(p => !p.isBenefitPlan && p.category !== 'Benefits Plan').length;
  const benefitsCount = policies.filter(p => p.isBenefitPlan || p.category === 'Benefits Plan').length;
  const activeCount = policies.filter(p => (p.status === 'active' || p.isActive)).length;
  const pausedCount = policies.filter(p => p.status === 'paused').length;

  return (
    <div className="knowledge-page">
      {/* Header */}
      <header className="knowledge-header">
        <div>
          <h1>
            <BookOpen size={26} color="#0a3a74" />
            Knowledge Base & Compliance Sentinel
          </h1>
          <p>
            Define corporate financial policies, configure employee benefit dropdown plans, and control autonomous AI enforcement rules.
          </p>
        </div>

        <div className="knowledge-header-actions">
          <Button 
            variant="secondary"
            onClick={() => handleOpenCreateModal('benefit')}
          >
            <HeartHandshake size={16} style={{ marginRight: '0.4rem' }} /> Add Benefit Plan
          </Button>

          <Button 
            onClick={() => handleOpenCreateModal('rule')}
          >
            <Plus size={16} style={{ marginRight: '0.4rem' }} /> Add AI Compliance Rule
          </Button>

          <Button variant="secondary" onClick={fetchPolicies} title="Refresh policies">
            <RefreshCw size={14} />
          </Button>
        </div>
      </header>

      {/* Executive Knowledge Cockpit Banner */}
      <div className="knowledge-cockpit-banner">
        <div className="cockpit-main-row">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span className="cockpit-tag">
              <Sparkles size={13} />
              Autonomous Policy Reasoning Engine
            </span>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: '#ffffff' }}>
              {activeCount} Active Rules Guarding Corporate Spend
            </h2>
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#cbd5e1' }}>
              Every uploaded invoice and submitted claim is evaluated in real-time against this statutory knowledge graph.
            </p>
          </div>

          <div className="cockpit-stats-deck">
            <div className="cockpit-stat-item">
              <span className="cockpit-stat-label">Total Knowledge Rules</span>
              <div className="cockpit-stat-num">{totalCount}</div>
            </div>

            <div className="cockpit-stat-item">
              <span className="cockpit-stat-label">Compliance Rules</span>
              <div className="cockpit-stat-num" style={{ color: '#89dad2' }}>{rulesCount}</div>
            </div>

            <div className="cockpit-stat-item">
              <span className="cockpit-stat-label">Benefits Dropdown Plans</span>
              <div className="cockpit-stat-num" style={{ color: '#86efac' }}>{benefitsCount}</div>
            </div>

            <div className="cockpit-stat-item">
              <span className="cockpit-stat-label">Paused Enforcement</span>
              <div className="cockpit-stat-num" style={{ color: pausedCount > 0 ? '#fde047' : '#94a3b8' }}>
                {pausedCount}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Template Adoption Bar */}
      <div className="template-adoption-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sparkles size={16} color="var(--brand-primary)" />
          <strong style={{ fontSize: '0.85rem', color: '#0f172a' }}>Adopt Pre-Built Enterprise Templates:</strong>
        </div>

        <div className="template-chips-row">
          {CORPORATE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.name}
              type="button"
              className="template-quick-chip"
              onClick={() => handleAdoptTemplate(tpl)}
            >
              + {tpl.name.split(' ')[0]} {tpl.name.split(' ')[1]}
            </button>
          ))}
        </div>
      </div>

      {/* Search and Filter Toolbar */}
      <div className="knowledge-toolbar">
        <div className="toolbar-top-row">
          {/* Search Input */}
          <div style={{ position: 'relative', flex: '1 1 300px' }}>
            <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px', top: '10px' }} />
            <input 
              type="text"
              className="knowledge-search-input"
              placeholder="Search policies, compliance rules, benefit plans, or codes..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Status Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>Status:</span>
            <div className="knowledge-filter-pills">
              {[
                { id: 'all', label: 'All Statuses' },
                { id: 'active', label: '🟢 Active' },
                { id: 'paused', label: '🟡 Paused' },
                { id: 'stopped', label: '🔴 Stopped' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  className={`knowledge-pill-btn ${statusFilter === tab.id ? 'active' : ''}`}
                  onClick={() => setStatusFilter(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Categories / Type Tabs */}
        <div className="toolbar-bottom-row">
          <div className="knowledge-filter-pills">
            {[
              { id: 'all', label: `All Items (${totalCount})` },
              { id: 'rules', label: `Compliance Rules (${rulesCount})` },
              { id: 'benefits', label: `Employee Benefits Dropdown (${benefitsCount})` }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                className={`knowledge-pill-btn ${filterTab === tab.id ? 'active' : ''}`}
                onClick={() => setFilterTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
            Showing {filteredPolicies.length} of {totalCount} policies
          </span>
        </div>
      </div>

      {/* Policies Grid */}
      {isLoading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} style={{ animation: 'spin 1s linear infinite', marginBottom: '0.75rem' }} />
          <div>Synchronizing corporate compliance rules and benefit plans...</div>
        </div>
      ) : filteredPolicies.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={searchQuery || statusFilter !== 'all' ? "No Matching Policies" : "Knowledge Base Empty"}
          description={
            searchQuery || statusFilter !== 'all'
              ? "No policies or benefit plans match your current search/filter criteria."
              : "Add AI compliance rules or employee benefit plans to guide automated approvals."
          }
          action={{
            label: 'Add First Rule or Plan',
            onClick: () => handleOpenCreateModal('rule')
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
                className={`policy-card status-${status}`}
              >
                {/* Header */}
                <div className="policy-card-header">
                  <div className="policy-title-wrap">
                    <div className="policy-name-row">
                      {isBenefit ? (
                        <HeartHandshake size={18} color="var(--brand-primary)" />
                      ) : (
                        <ShieldCheck size={18} color="#0a3a74" />
                      )}
                      <h3 className="policy-name-text">{policy.name}</h3>
                    </div>

                    <div className="policy-badges-row">
                      <Badge variant={status === 'active' ? 'success' : (status === 'paused' ? 'warning' : 'danger')}>
                        {status.toUpperCase()}
                      </Badge>
                      <Badge variant="default">{policy.category || 'Compliance'}</Badge>
                      {isBenefit && (
                        <span style={{ fontSize: '0.7rem', backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', padding: '1px 6px', borderRadius: '4px', fontWeight: 600 }}>
                          🏷️ Expenses Dropdown
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button 
                      type="button"
                      onClick={() => handleOpenEditModal(policy)}
                      style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: '4px' }}
                      title="Edit Policy"
                    >
                      <Edit3 size={15} />
                    </button>
                    <button 
                      type="button"
                      onClick={() => handleDelete(policy._id, policy.name, isBenefit)} 
                      style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
                      title="Delete Policy"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Body */}
                <div className="policy-card-body">
                  <p className="policy-content-text">
                    {policy.content}
                  </p>

                  {/* Benefit Allowance Details */}
                  {isBenefit && policy.benefitDetails && (
                    <div className="benefit-allowance-box">
                      <div className="allowance-amount-row">
                        <span style={{ color: '#64748b' }}>Allowance Cap:</span>
                        <span className="allowance-val">
                          ₹{Number(policy.benefitDetails.allowance || 0).toLocaleString('en-IN')} ({policy.benefitDetails.frequency || 'Annual'})
                        </span>
                      </div>
                      {policy.benefitDetails.planCode && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b' }}>
                          <span>Plan Code:</span>
                          <code style={{ fontWeight: 600, color: '#0a3a74' }}>{policy.benefitDetails.planCode}</code>
                        </div>
                      )}
                      {policy.benefitDetails.eligibility && (
                        <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '2px' }}>
                          <strong>Eligibility:</strong> {policy.benefitDetails.eligibility}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Actions / Status Controls */}
                  <div className="policy-actions-bar">
                    <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                      Enforced by Qwen 3 Agent
                    </span>

                    <div className="status-control-btns">
                      {status === 'active' && (
                        <>
                          <button
                            type="button"
                            className="status-btn pause-btn"
                            onClick={() => handleStatusChange(policy._id, 'paused')}
                            title="Temporarily pause enforcement"
                          >
                            <Pause size={12} /> Pause
                          </button>
                          <button
                            type="button"
                            className="status-btn stop-btn"
                            onClick={() => handleStatusChange(policy._id, 'stopped')}
                            title="Decommission rule"
                          >
                            <StopCircle size={12} /> Stop
                          </button>
                        </>
                      )}

                      {status === 'paused' && (
                        <button
                          type="button"
                          className="status-btn resume-btn"
                          onClick={() => handleStatusChange(policy._id, 'active')}
                          title="Resume rule enforcement"
                        >
                          <Play size={12} /> Resume Rule
                        </button>
                      )}

                      {status === 'stopped' && (
                        <button
                          type="button"
                          className="status-btn resume-btn"
                          onClick={() => handleStatusChange(policy._id, 'active')}
                          title="Reactivate rule"
                        >
                          <Play size={12} /> Reactivate
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Policy Modal */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={editingPolicyId ? 'Edit Knowledge Item' : (formMode === 'benefit' ? 'Create Employee Benefit Plan' : 'Add Autonomous Compliance Rule')}
      >
        <form onSubmit={handleSavePolicy} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Mode Switcher if creating new */}
          {!editingPolicyId && (
            <div style={{ display: 'flex', backgroundColor: '#f1f5f9', padding: '3px', borderRadius: '8px' }}>
              <button
                type="button"
                onClick={() => setFormMode('rule')}
                style={{
                  flex: 1,
                  padding: '8px',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.85rem',
                  fontWeight: formMode === 'rule' ? 600 : 400,
                  backgroundColor: formMode === 'rule' ? '#ffffff' : 'transparent',
                  color: formMode === 'rule' ? '#0a3a74' : '#64748b',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <ShieldCheck size={16} /> AI Compliance Rule
              </button>
              <button
                type="button"
                onClick={() => setFormMode('benefit')}
                style={{
                  flex: 1,
                  padding: '8px',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.85rem',
                  fontWeight: formMode === 'benefit' ? 600 : 400,
                  backgroundColor: formMode === 'benefit' ? '#ffffff' : 'transparent',
                  color: formMode === 'benefit' ? '#0a3a74' : '#64748b',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <HeartHandshake size={16} /> Employee Benefit Plan
              </button>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>
              {formMode === 'benefit' ? 'Benefit Plan Name' : 'Policy / Rule Title'}
            </label>
            <input
              type="text"
              required
              placeholder={formMode === 'benefit' ? 'e.g., Annual Health & Wellness Grant' : 'e.g., Hotel Lodging Ceiling Policy'}
              value={newPolicyName}
              onChange={e => setNewPolicyName(e.target.value)}
              style={{
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '0.875rem'
              }}
            />
          </div>

          {formMode === 'rule' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>Category</label>
              <select
                value={newCategory}
                onChange={e => setNewCategory(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.875rem',
                  backgroundColor: '#ffffff'
                }}
              >
                <option>Expense Policy</option>
                <option>AP & Invoicing Policy</option>
                <option>Travel & Per Diem</option>
                <option>Procurement & PO</option>
                <option>Tax & Compliance</option>
                <option>General Operational</option>
              </select>
            </div>
          )}

          {formMode === 'benefit' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>Allowance Cap (₹)</label>
                <input
                  type="number"
                  required
                  placeholder="25000"
                  value={newAllowance}
                  onChange={e => setNewAllowance(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.875rem'
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>Frequency</label>
                <select
                  value={newFrequency}
                  onChange={e => setNewFrequency(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.875rem',
                    backgroundColor: '#ffffff'
                  }}
                >
                  <option>Annual</option>
                  <option>Monthly</option>
                  <option>Quarterly</option>
                  <option>One-time</option>
                </select>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>
              {formMode === 'benefit' ? 'Coverage Description & Rules' : 'Policy Text (Enforced by AI Reasoner)'}
            </label>
            <textarea
              required
              rows={4}
              placeholder={formMode === 'benefit' ? 'Detail eligible health/fitness/travel expenses and reimbursement requirements...' : 'Explain allowable thresholds, documentation required, and conditions for automatic approval or rejection...'}
              value={newPolicyContent}
              onChange={e => setNewPolicyContent(e.target.value)}
              style={{
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '0.875rem',
                fontFamily: 'inherit',
                resize: 'vertical'
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid #f1f5f9' }}>
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : (editingPolicyId ? 'Update Policy' : 'Save & Enforce')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
