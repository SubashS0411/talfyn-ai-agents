import React, { useState, useEffect } from 'react';
import { 
  Upload, Receipt, HeartHandshake, Eye, ShieldCheck, 
  AlertCircle, CheckCircle2, FileText, ArrowRight 
} from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Table } from '../components/Table/Table';
import { Badge } from '../components/Badge/Badge';
import { Modal } from '../components/Modal/Modal';
import { Input } from '../components/Input/Input';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { showToast } from '../components/Toast/Toast';

export const Expenses = () => {
  const [expenses, setExpenses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Submit Expense Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({ category: '', amount: '', date: '' });

  // Employee Benefits Section State
  const [benefitsPlans, setBenefitsPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [isBenefitModalOpen, setIsBenefitModalOpen] = useState(false);
  const [selectedPlanDetails, setSelectedPlanDetails] = useState(null);

  const fetchExpenses = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/expenses', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        if (res.status === 404) {
          setExpenses([]);
          return;
        }
        throw new Error('Failed to fetch expenses');
      }
      const data = await res.json();
      setExpenses(data);
    } catch (err) {
      console.error(err);
      setError('Could not load expenses. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchBenefitsPlans = async () => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/knowledge/benefits-plans', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setBenefitsPlans(data);
        if (data.length > 0 && !selectedPlanId) {
          setSelectedPlanId(data[0]._id);
          setSelectedPlanDetails(data[0]);
        }
      }
    } catch (err) {
      console.warn('Could not load benefits plans:', err.message);
    }
  };

  useEffect(() => {
    fetchExpenses();
    fetchBenefitsPlans();
  }, []);

  const handlePlanSelect = (e) => {
    const id = e.target.value;
    setSelectedPlanId(id);
    const plan = benefitsPlans.find(p => p._id === id);
    setSelectedPlanDetails(plan || null);
  };

  const handleOpenBenefitModal = () => {
    const plan = benefitsPlans.find(p => p._id === selectedPlanId) || benefitsPlans[0];
    if (plan) {
      setSelectedPlanDetails(plan);
      setIsBenefitModalOpen(true);
    } else {
      showToast('error', 'No Benefits Plan Selected', 'Please select a benefits plan from the dropdown first.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/expenses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });
      
      if (!res.ok) throw new Error('Failed to submit expense');
      
      setIsModalOpen(false);
      setFormData({ category: '', amount: '', date: '' });
      showToast('success', 'Expense Submitted', 'Expense report submitted and queued for policy verification.');
      fetchExpenses();
    } catch (err) {
      showToast('error', 'Submission Failed', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusVariant = (status) => {
    const s = (status || '').toLowerCase();
    if (s.includes('approve')) return 'success';
    if (s.includes('reject')) return 'danger';
    if (s.includes('pending') || s.includes('review')) return 'warning';
    return 'default';
  };

  const columns = [
    { 
      header: 'Expense ID', 
      accessor: 'id', 
      render: (row) => <a href={`/expenses/${row.id}`} style={{ fontWeight: 600, color: 'var(--brand-primary)' }}>{row.id.substring(0,8)}...</a> 
    },
    { header: 'Employee', accessor: 'employee' },
    { header: 'Category', accessor: 'category' },
    { header: 'Amount', accessor: 'amount' },
    { header: 'Date', accessor: 'date' },
    { 
      header: 'Status', 
      render: (row) => <Badge variant={getStatusVariant(row.status)}>{row.status}</Badge> 
    },
    { 
      header: 'Action', 
      render: (row) => <Button variant="secondary" onClick={() => window.location.href=`/expenses/${row.id}`}>Review</Button> 
    },
  ];

  const currentPlan = selectedPlanDetails || benefitsPlans[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* ─── EMPLOYEE BENEFITS SECTION (TOP OF PAGE) ────────────────────── */}
      <section 
        className="employee-benefits-banner"
        style={{
          background: 'linear-gradient(135deg, #f8fafc 0%, #edf4fc 100%)',
          border: '1px solid #cbd5e1',
          borderRadius: 'var(--radius-lg)',
          padding: '1.25rem 1.5rem',
          boxShadow: '0 2px 4px rgba(0,0,0,0.03)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ backgroundColor: '#e0f2fe', padding: '10px', borderRadius: '10px', color: 'var(--brand-primary)' }}>
              <HeartHandshake size={24} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                  Employee Benefits
                </h2>
                <span style={{ fontSize: '0.72rem', backgroundColor: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '12px', fontWeight: 600 }}>
                  Active Coverage
                </span>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: '4px 0 0 0' }}>
                Check company-sponsored benefits plans, allowances, medical coverage, and eligibility rules.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <label htmlFor="benefits-plan-select" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                Benefits Plan:
              </label>
              <select
                id="benefits-plan-select"
                value={selectedPlanId}
                onChange={handlePlanSelect}
                style={{
                  padding: '0.55rem 0.85rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid #94a3b8',
                  backgroundColor: '#ffffff',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                  minWidth: '280px',
                  cursor: 'pointer'
                }}
              >
                {benefitsPlans.length === 0 ? (
                  <option value="">Loading benefits plans...</option>
                ) : (
                  benefitsPlans.map(plan => {
                    const statusText = plan.status === 'paused' ? ' [Paused]' : plan.status === 'stopped' ? ' [Stopped]' : '';
                    return (
                      <option key={plan._id} value={plan._id}>
                        {plan.name}{statusText}
                      </option>
                    );
                  })
                )}
              </select>
            </div>

            <Button 
              id="view-benefits-btn"
              onClick={handleOpenBenefitModal}
              disabled={benefitsPlans.length === 0}
            >
              <Eye size={16} style={{ marginRight: '0.4rem' }} /> View Benefits
            </Button>
          </div>
        </div>

        {/* Quick Preview Card */}
        {currentPlan && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#ffffff', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.85rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={18} color="#0284c7" />
              <span style={{ fontWeight: 600, color: '#1e293b' }}>{currentPlan.name}</span>
              {currentPlan.status === 'paused' && (
                <span style={{ fontSize: '0.7rem', backgroundColor: '#fef3c7', color: '#b45309', padding: '1px 6px', borderRadius: '4px', fontWeight: 600 }}>
                  Temporarily Paused
                </span>
              )}
              {currentPlan.status === 'stopped' && (
                <span style={{ fontSize: '0.7rem', backgroundColor: '#fee2e2', color: '#b91c1c', padding: '1px 6px', borderRadius: '4px', fontWeight: 600 }}>
                  Stopped
                </span>
              )}
            </div>
            <div>
              <span style={{ color: '#64748b' }}>Allowance Cap: </span>
              <strong style={{ color: '#0f172a' }}>
                ₹{Number(currentPlan.benefitDetails?.allowance || 25000).toLocaleString('en-IN')} ({currentPlan.benefitDetails?.frequency || 'Annual'})
              </strong>
            </div>
          </div>
        )}
      </section>

      {/* ─── EXPENSES PAGE HEADER & ACTIONS ─────────────────────────────── */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Expenses</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Employee expense reports and reimbursements</p>
        </div>
        <Button onClick={() => setIsModalOpen(true)}>
          <Upload size={18} style={{ marginRight: '0.5rem' }} />
          Submit Expense
        </Button>
      </header>

      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading expenses...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : expenses.length === 0 ? (
        <EmptyState 
          icon={Receipt}
          title="No Expenses Found"
          description="Your team hasn't submitted any expense reports yet."
          action={<Button onClick={() => setIsModalOpen(true)}>Submit Expense</Button>}
        />
      ) : (
        <Table columns={columns} data={expenses} />
      )}

      {/* ─── MODAL: VIEW EMPLOYEE BENEFITS DETAILS ─────────────────────── */}
      <Modal 
        isOpen={isBenefitModalOpen} 
        onClose={() => setIsBenefitModalOpen(false)} 
        title={`Employee Benefits: ${currentPlan?.name || 'Plan Details'}`}
        maxWidth="650px"
      >
        {currentPlan && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Header Highlight */}
            <div style={{ backgroundColor: '#f0f9ff', padding: '1rem', borderRadius: '8px', border: '1px solid #bae6fd' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 4px 0', color: '#0369a1' }}>
                    {currentPlan.name}
                  </h3>
                  <div style={{ fontSize: '0.8rem', color: '#0284c7', fontWeight: 500 }}>
                    Plan Code: {currentPlan.benefitDetails?.planCode || 'BEN-GEN'}
                  </div>
                </div>
                <div>
                  {currentPlan.status === 'paused' ? (
                    <Badge variant="warning">🟡 Temporarily Paused</Badge>
                  ) : currentPlan.status === 'stopped' ? (
                    <Badge variant="danger">🔴 Stopped</Badge>
                  ) : (
                    <Badge variant="success">🟢 Active & Enforced</Badge>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '1.5rem', marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #e0f2fe' }}>
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Reimbursement Cap</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>
                    ₹{Number(currentPlan.benefitDetails?.allowance || 25000).toLocaleString('en-IN')}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Frequency</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 600, color: '#334155' }}>
                    {currentPlan.benefitDetails?.frequency || 'Annual'}
                  </div>
                </div>
              </div>
            </div>

            {/* Coverage Details */}
            <div>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '6px', color: '#1e293b' }}>
                Coverage Scope & Description
              </h4>
              <p style={{ fontSize: '0.875rem', color: '#475569', lineHeight: 1.5, margin: 0 }}>
                {currentPlan.benefitDetails?.coverage || currentPlan.content}
              </p>
            </div>

            {/* Eligibility */}
            <div>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '6px', color: '#1e293b' }}>
                Eligibility Requirements
              </h4>
              <p style={{ fontSize: '0.875rem', color: '#475569', lineHeight: 1.5, margin: 0 }}>
                {currentPlan.benefitDetails?.eligibility || 'All active full-time company employees in good standing.'}
              </p>
            </div>

            {/* How to Claim */}
            <div style={{ backgroundColor: '#f8fafc', padding: '0.85rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
              <h4 style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: '4px', color: '#334155' }}>
                How to Claim This Benefit:
              </h4>
              <p style={{ fontSize: '0.8rem', color: '#64748b', margin: 0, lineHeight: 1.4 }}>
                {currentPlan.benefitDetails?.claimProcess || 'Click "Submit Expense", choose the category corresponding to this plan, attach payment receipts, and submit for automated AI compliance check.'}
              </p>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
              <Button variant="secondary" onClick={() => setIsBenefitModalOpen(false)}>Close</Button>
              <Button 
                onClick={() => {
                  setIsBenefitModalOpen(false);
                  setFormData({
                    category: `Employee Benefits - ${currentPlan.name}`,
                    amount: '',
                    date: new Date().toISOString().split('T')[0]
                  });
                  setIsModalOpen(true);
                }}
              >
                Claim This Benefit &rarr;
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ─── MODAL: SUBMIT NEW EXPENSE ──────────────────────────────────── */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Submit New Expense">
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Input 
            label="Category (e.g. Travel, Meals, Employee Benefits)" 
            required 
            value={formData.category} 
            onChange={e => setFormData({...formData, category: e.target.value})} 
          />
          <Input 
            label="Amount (₹)" 
            type="number" 
            step="0.01" 
            required 
            value={formData.amount} 
            onChange={e => setFormData({...formData, amount: e.target.value})} 
          />
          <Input 
            label="Date" 
            type="date" 
            required 
            value={formData.date} 
            onChange={e => setFormData({...formData, date: e.target.value})} 
          />
          
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1.5rem' }}>
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Submitting...' : 'Submit Expense'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
