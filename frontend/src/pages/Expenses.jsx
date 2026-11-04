import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { 
  Upload, Receipt, HeartHandshake, Eye, ShieldCheck, 
  AlertCircle, CheckCircle2, FileText, ArrowRight,
  Search, UserCheck, Users, X, Plus, AlertTriangle
} from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Table } from '../components/Table/Table';
import { Badge } from '../components/Badge/Badge';
import { Modal } from '../components/Modal/Modal';
import { Input } from '../components/Input/Input';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { showToast } from '../components/Toast/Toast';

const EMPLOYEE_ROSTER = [
  { id: 'EMP-1042', name: 'Bodhi', role: 'Finance Manager' },
  { id: 'EMP-1015', name: 'Swetha', role: 'Auditor' },
  { id: 'EMP-1088', name: 'Kantha', role: 'Operations Lead' },
  { id: 'EMP-1055', name: 'Roddy', role: 'Senior Engineer' },
  { id: 'EMP-1066', name: 'Mathew', role: 'Product Specialist' },
  { id: 'EMP-1077', name: 'Dileep', role: 'Business Analyst' },
  { id: 'EMP-1001', name: 'Alex Vance', role: 'Company Admin' }
];

const EMPLOYEE_MAP = {
  'EMP-1042': 'Bodhi',
  'EMP-1015': 'Swetha',
  'EMP-1088': 'Kantha',
  'EMP-1055': 'Roddy',
  'EMP-1066': 'Mathew',
  'EMP-1077': 'Dileep',
  'EMP-1001': 'Alex Vance',
  'EMP-1000': 'Talfyn Super Admin'
};

export const Expenses = () => {
  const [expenses, setExpenses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Submit Expense Modal State (for benefit claims)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({ category: '', amount: '', date: '', employeeId: 'EMP-1042', employeeName: 'Bodhi', description: '' });
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptFileName, setReceiptFileName] = useState('');

  // Employee Benefits Section State
  const [benefitsPlans, setBenefitsPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [isBenefitModalOpen, setIsBenefitModalOpen] = useState(false);
  const [selectedPlanDetails, setSelectedPlanDetails] = useState(null);

  // Employee ID Tracking State
  const [trackingEmployeeId, setTrackingEmployeeId] = useState('');

  const fetchExpenses = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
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
    if (!formData.employeeId || !formData.employeeId.trim()) {
      showToast('error', 'Employee ID Required', 'Please provide a valid Employee ID (e.g. EMP-1042).');
      return;
    }
    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      showToast('error', 'Valid Amount Required', 'Please enter a valid amount.');
      return;
    }

    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const submitData = new FormData();
      const cleanEmpId = formData.employeeId.trim();
      const resolvedName = formData.employeeName?.trim() || EMPLOYEE_MAP[cleanEmpId.toUpperCase()] || '';
      submitData.append('employeeId', cleanEmpId);
      if (resolvedName) {
        submitData.append('employeeName', resolvedName);
      }
      submitData.append('category', formData.category);
      submitData.append('amount', formData.amount);
      submitData.append('date', formData.date || new Date().toISOString().split('T')[0]);
      submitData.append('description', formData.description || formData.category);
      submitData.append('isBenefitClaim', /benefit|wellness|grant|allowance|certification|ergonomic|meal/i.test(formData.category) ? 'true' : 'false');
      
      if (receiptFile) {
        submitData.append('receipt', receiptFile);
      }

      const res = await fetch('http://localhost:8000/api/expenses', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: submitData
      });
      
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || 'Failed to submit expense');
      
      setIsModalOpen(false);
      setFormData({ category: '', amount: '', date: '', employeeId: 'EMP-1042', employeeName: 'Bodhi', description: '' });
      setReceiptFile(null);
      setReceiptFileName('');

      if (resData.verified || resData.expense?.status === 'approved') {
        showToast('success', 'Benefit / Expense Approved!', resData.expense?.policyCheck?.explanation || 'Verified Employee ID, rules, and payment receipt. Claim approved.');
      } else {
        showToast('warning', 'Submitted for Review', resData.expense?.policyCheck?.explanation || 'Expense submitted and queued for manager verification.');
      }
      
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
    if (s.includes('pending') || s.includes('review') || s.includes('escalat')) return 'warning';
    return 'default';
  };

  const columns = [
    { 
      header: 'Expense ID', 
      accessor: 'id', 
      render: (row) => (
        <a href={`/expenses/${row.id}`} style={{ fontWeight: 600, color: 'var(--brand-primary)' }}>
          {row.id.substring(0, 8)}...
        </a>
      )
    },
    { 
      header: 'Employee ID', 
      accessor: 'employeeId',
      render: (row) => (
        <span 
          id={`employee-id-${row.id}`}
          style={{ 
            fontFamily: 'monospace', 
            fontWeight: 700, 
            padding: '2px 8px', 
            borderRadius: '4px', 
            backgroundColor: '#f1f5f9', 
            color: '#0f172a',
            border: '1px solid #cbd5e1',
            fontSize: '0.82rem',
            letterSpacing: '0.03em'
          }}
        >
          {row.employeeId || 'EMP-1001'}
        </span>
      )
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

  // Distinct Employee IDs for quick tracking buttons
  const uniqueEmployeeIds = Array.from(new Set(expenses.map(e => e.employeeId).filter(Boolean)));

  // Filtered expenses based on tracking search or selected chip
  const filteredExpenses = expenses.filter(exp => {
    if (!trackingEmployeeId) return true;
    const term = trackingEmployeeId.toLowerCase().trim();
    return (
      (exp.employeeId && exp.employeeId.toLowerCase().includes(term)) ||
      (exp.employee && exp.employee.toLowerCase().includes(term))
    );
  });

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
              variant="secondary"
            >
              <Eye size={16} style={{ marginRight: '0.4rem' }} /> View Benefits
            </Button>
            <Button 
              id="claim-benefits-btn"
              onClick={() => {
                const plan = benefitsPlans.find(p => p._id === selectedPlanId) || benefitsPlans[0];
                setFormData({
                  employeeId: 'EMP-1042',
                  employeeName: 'Bodhi',
                  category: plan ? plan.name : 'Professional Upskilling & Certification Grant',
                  amount: '',
                  date: new Date().toISOString().split('T')[0],
                  description: ''
                });
                setReceiptFile(null);
                setReceiptFileName('');
                setIsModalOpen(true);
              }}
              disabled={benefitsPlans.length === 0}
              variant="primary"
            >
              <HeartHandshake size={16} style={{ marginRight: '0.4rem' }} /> Claim Benefit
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

      {/* ─── EXPENSES PAGE HEADER & ADD EXPENSE ACTION ─────────────────── */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Expenses</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Employee expense reports, tracking, and reimbursement oversight</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <NavLink 
            to="/escalations" 
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              backgroundColor: '#fffbeb',
              border: '1px solid #fde68a',
              color: '#b45309',
              padding: '6px 14px',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.85rem',
              fontWeight: 600,
              textDecoration: 'none'
            }}
          >
            <AlertTriangle size={15} color="#d97706" /> View Escalations
          </NavLink>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: '#64748b', backgroundColor: '#f8fafc', padding: '6px 14px', borderRadius: '20px', border: '1px solid #e2e8f0' }}>
            <Users size={16} color="var(--brand-primary)" />
            <span>Tracking <strong>{expenses.length}</strong> reports across <strong>{uniqueEmployeeIds.length}</strong> employees</span>
          </div>
          <Button 
            id="add-expense-btn"
            onClick={() => {
              setFormData({
                employeeId: 'EMP-1042',
                employeeName: 'Bodhi',
                category: currentPlan ? currentPlan.name : 'Travel & Accommodation',
                amount: '',
                date: new Date().toISOString().split('T')[0],
                description: ''
              });
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} style={{ marginRight: '0.4rem' }} /> Add Expense
          </Button>
        </div>
      </header>

      {/* ─── EMPLOYEE ID TRACKER BAR ────────────────────────────────────── */}
      <div 
        id="employee-id-tracker"
        style={{
          backgroundColor: '#ffffff',
          padding: '0.875rem 1.25rem',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--border-color)',
          boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          {/* Tracking Search Input */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: '280px', backgroundColor: '#f8fafc', padding: '0.5rem 0.85rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <Search size={16} color="#64748b" />
            <input
              id="employee-id-tracker-input"
              type="text"
              placeholder="Track expenses by Employee ID (e.g. EMP-1042) or Employee Name..."
              value={trackingEmployeeId}
              onChange={(e) => setTrackingEmployeeId(e.target.value)}
              style={{
                border: 'none',
                outline: 'none',
                backgroundColor: 'transparent',
                width: '100%',
                fontSize: '0.875rem',
                color: '#1e293b'
              }}
            />
            {trackingEmployeeId && (
              <button
                id="clear-employee-id-tracker"
                onClick={() => setTrackingEmployeeId('')}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  fontSize: '0.85rem',
                  padding: '0 4px'
                }}
                title="Clear tracking filter"
              >
                ✕
              </button>
            )}
          </div>

          {/* Quick Employee ID Tracking Chips */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b', marginRight: '4px' }}>
              Track Employee ID:
            </span>
            <button
              id="filter-emp-all"
              onClick={() => setTrackingEmployeeId('')}
              style={{
                padding: '3px 10px',
                borderRadius: '14px',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
                border: !trackingEmployeeId ? '1px solid var(--brand-primary)' : '1px solid #e2e8f0',
                backgroundColor: !trackingEmployeeId ? '#eff6ff' : '#ffffff',
                color: !trackingEmployeeId ? 'var(--brand-primary)' : '#64748b'
              }}
            >
              All
            </button>
            {uniqueEmployeeIds.map(empId => {
              const isSelected = trackingEmployeeId.toLowerCase() === empId.toLowerCase();
              return (
                <button
                  key={empId}
                  id={`filter-emp-${empId.toLowerCase()}`}
                  onClick={() => setTrackingEmployeeId(isSelected ? '' : empId)}
                  style={{
                    padding: '3px 10px',
                    borderRadius: '14px',
                    fontSize: '0.75rem',
                    fontFamily: 'monospace',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: isSelected ? '1px solid var(--brand-primary)' : '1px solid #e2e8f0',
                    backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                    color: isSelected ? 'var(--brand-primary)' : '#334155'
                  }}
                >
                  {empId}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tracking Notification Pill */}
        {trackingEmployeeId && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8rem', color: '#0369a1', backgroundColor: '#f0f9ff', padding: '5px 12px', borderRadius: '4px', border: '1px solid #bae6fd' }}>
            <span>
              Tracking active for: <strong>"{trackingEmployeeId}"</strong> &mdash; Showing <strong>{filteredExpenses.length}</strong> matching record{filteredExpenses.length === 1 ? '' : 's'}
            </span>
            <button
              onClick={() => setTrackingEmployeeId('')}
              style={{ background: 'none', border: 'none', color: '#0284c7', textDecoration: 'underline', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
            >
              Reset filter
            </button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading expenses...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : filteredExpenses.length === 0 ? (
        <EmptyState 
          icon={Receipt}
          title={trackingEmployeeId ? `No Expenses Found for "${trackingEmployeeId}"` : "No Expenses Found"}
          description={trackingEmployeeId ? "No expense reports match this Employee ID or employee name." : "Your team has not recorded any expense reports yet."}
        />
      ) : (
        <Table columns={columns} data={filteredExpenses} />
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
                {currentPlan.benefitDetails?.claimProcess || 'Eligible expenses under this plan are tracked automatically using your Employee ID when submitted.'}
              </p>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
              <Button variant="secondary" onClick={() => setIsBenefitModalOpen(false)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ─── MODAL: ADD NEW EXPENSE OR BENEFIT CLAIM ───────────────────── */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Submit Expense or Benefit Claim" maxWidth="600px">
        {(() => {
          const selectedPlan = benefitsPlans.find(p => p.name === formData.category);
          const planCap = selectedPlan?.benefitDetails?.allowance || 25000;
          const enteredAmt = parseFloat(formData.amount) || 0;
          const isBenefit = /benefit|wellness|grant|allowance|certification|ergonomic|meal/i.test(formData.category) || selectedPlan?.isBenefitPlan;
          const isWithin = enteredAmt > 0 && enteredAmt <= planCap;
          const isOver = enteredAmt > planCap;

          return (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              
              {/* Employee ID & Name Resolution */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                    Employee ID <strong style={{ color: '#ef4444' }}>*</strong>
                  </label>
                  {formData.employeeName && (
                    <span style={{ fontSize: '0.8rem', color: '#0284c7', fontWeight: 600 }}>
                      Employee: {formData.employeeName}
                    </span>
                  )}
                </div>
                <input
                  id="expense-employee-id"
                  type="text"
                  required
                  placeholder="e.g. EMP-1042"
                  value={formData.employeeId || ''}
                  onChange={e => {
                    const val = e.target.value;
                    const mappedName = EMPLOYEE_MAP[val.trim().toUpperCase()];
                    setFormData({
                      ...formData,
                      employeeId: val,
                      employeeName: mappedName || formData.employeeName
                    });
                  }}
                  style={{
                    width: '100%',
                    padding: '0.6rem 0.75rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.875rem',
                    boxSizing: 'border-box'
                  }}
                />
                <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                  {EMPLOYEE_ROSTER.map(emp => (
                    <button
                      type="button"
                      key={emp.id}
                      onClick={() => setFormData({ ...formData, employeeId: emp.id, employeeName: emp.name })}
                      style={{
                        padding: '3px 8px',
                        borderRadius: '4px',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        backgroundColor: formData.employeeId === emp.id ? '#0284c7' : '#f1f5f9',
                        color: formData.employeeId === emp.id ? '#ffffff' : '#334155',
                        border: '1px solid #cbd5e1',
                        cursor: 'pointer'
                      }}
                    >
                      {emp.id} ({emp.name})
                    </button>
                  ))}
                </div>
              </div>

              {/* Policy Rule / Benefit Plan Category */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                  <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                    Policy Rule / Benefit Plan <strong style={{ color: '#ef4444' }}>*</strong>
                  </label>
                  {isBenefit && (
                    <span style={{ fontSize: '0.75rem', color: '#0284c7', fontWeight: 600 }}>
                      Allowance Cap: ₹{planCap.toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
                <select
                  id="expense-rule-select"
                  value={formData.category}
                  onChange={e => setFormData({ ...formData, category: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.6rem 0.75rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    fontSize: '0.875rem',
                    marginBottom: '0.6rem',
                    cursor: 'pointer',
                    boxSizing: 'border-box'
                  }}
                >
                  <option value="">-- Select from Knowledge Rules & Plans --</option>
                  {benefitsPlans.map(plan => (
                    <option key={plan._id} value={plan.name}>
                      {plan.name} {plan.benefitDetails?.allowance ? `(Cap: ₹${plan.benefitDetails.allowance.toLocaleString('en-IN')})` : ''}
                    </option>
                  ))}
                </select>
                <Input 
                  label="Category Name / Purpose" 
                  required 
                  value={formData.category} 
                  onChange={e => setFormData({...formData, category: e.target.value})} 
                  placeholder="e.g. Professional Upskilling & Certification Grant, Trip Leave Allowance"
                />
              </div>

              {/* Amount with live verification indicator */}
              <div>
                <Input 
                  label="Claim Amount (₹)" 
                  type="number" 
                  step="0.01" 
                  required 
                  min="1"
                  value={formData.amount} 
                  onChange={e => setFormData({...formData, amount: e.target.value})} 
                  placeholder={`e.g. ${Math.round(planCap * 0.5)}`}
                />
                {isBenefit && isWithin && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 10px', backgroundColor: '#dcfce7', color: '#15803d', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 600, marginTop: '4px' }}>
                    <CheckCircle2 size={15} />
                    <span>✓ Amount ₹{enteredAmt.toLocaleString('en-IN')} is within policy allowance cap (₹{planCap.toLocaleString('en-IN')}). Will be auto-approved.</span>
                  </div>
                )}
                {isBenefit && isOver && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 10px', backgroundColor: '#fef3c7', color: '#b45309', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 600, marginTop: '4px' }}>
                    <AlertCircle size={15} />
                    <span>⚠️ Amount ₹{enteredAmt.toLocaleString('en-IN')} exceeds policy allowance cap (₹{planCap.toLocaleString('en-IN')}). Requires manager review.</span>
                  </div>
                )}
              </div>

              {/* Date & Description */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '0.75rem' }}>
                <Input 
                  label="Claim Date" 
                  type="date" 
                  required 
                  value={formData.date} 
                  onChange={e => setFormData({...formData, date: e.target.value})} 
                />
                <Input
                  label="Description / Item Purpose"
                  placeholder="e.g. AWS Certification Voucher / Diagnostic bills"
                  value={formData.description}
                  onChange={e => setFormData({...formData, description: e.target.value})}
                />
              </div>

              {/* Invoice or Payment Receipt Upload */}
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem', color: '#334155' }}>
                  Invoice or Payment Receipt Document <strong style={{ color: '#ef4444' }}>*</strong>
                </label>
                <input
                  type="file"
                  id="expense-receipt-file-input"
                  accept=".pdf,image/png,image/jpeg,image/jpg,image/webp"
                  style={{ display: 'none' }}
                  onChange={e => {
                    if (e.target.files && e.target.files[0]) {
                      setReceiptFile(e.target.files[0]);
                      setReceiptFileName(e.target.files[0].name);
                    }
                  }}
                />

                {!receiptFile ? (
                  <div
                    onClick={() => document.getElementById('expense-receipt-file-input').click()}
                    style={{
                      border: '2px dashed #94a3b8',
                      borderRadius: '8px',
                      padding: '1rem',
                      textAlign: 'center',
                      backgroundColor: '#f8fafc',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <Upload size={22} color="#0284c7" />
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#0f172a' }}>
                      Click to Attach Invoice or Payment Receipt (PDF / Image)
                    </span>
                    <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      Required for automated AI verification and instant approval
                    </span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.6rem 0.85rem', backgroundColor: '#e0f2fe', border: '1px solid #bae6fd', borderRadius: '8px', fontSize: '0.85rem', color: '#0369a1', fontWeight: 500 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                      <FileText size={18} color="#0284c7" />
                      <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                        {receiptFileName} ({Math.round(receiptFile.size / 1024)} KB)
                      </span>
                      <span style={{ fontSize: '0.7rem', backgroundColor: '#dcfce7', color: '#15803d', padding: '1px 6px', borderRadius: '4px', fontWeight: 600 }}>
                        Attached ✓
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setReceiptFile(null); setReceiptFileName(''); }}
                      style={{ border: 'none', background: 'transparent', color: '#0369a1', cursor: 'pointer', padding: '2px 6px', fontWeight: 'bold' }}
                      title="Remove file"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid #e2e8f0' }}>
                <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>Cancel</Button>
                <Button id="submit-expense-modal-btn" type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'AI Verifying...' : 'Verify & Approve Claim'}
                </Button>
              </div>
            </form>
          );
        })()}
      </Modal>
    </div>
  );
};
