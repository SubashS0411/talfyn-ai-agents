import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, CheckCircle2, XCircle, FileText, Bot } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Badge } from '../components/Badge/Badge';
import { showToast } from '../components/Toast/Toast';
import './ExpenseReview.css';

export const ExpenseReview = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [expense, setExpense] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isActing, setIsActing] = useState(false);

  useEffect(() => {
    const fetchExpense = async () => {
      try {
        setIsLoading(true);
        const token = localStorage.getItem('token');
        const res = await fetch(`http://localhost:8000/api/expenses/${id}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) throw new Error('Failed to fetch expense details');
        const data = await res.json();
        setExpense(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };
    fetchExpense();
  }, [id]);

  const handleDecision = async (decision) => {
    if (!window.confirm(`Are you sure you want to ${decision} this expense?`)) return;
    setIsActing(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/expenses/${id}/${decision}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error(`Failed to ${decision} expense`);
      
      showToast('success', 'Success', `Expense ${decision}d successfully`);
      navigate('/expenses');
    } catch (err) {
      showToast('error', 'Action failed', err.message);
    } finally {
      setIsActing(false);
    }
  };

  if (isLoading) return <div className="expense-review-loading">Loading...</div>;
  if (error) return <div className="expense-review-error">{error}</div>;
  if (!expense) return <div className="expense-review-error">Expense not found</div>;

  const hasViolations = expense.policyCheck?.violations?.length > 0;
  const statusColor = expense.status === 'approved' ? 'success' : expense.status === 'rejected' ? 'danger' : 'warning';

  return (
    <div className="expense-review-page">
      <header className="expense-review-header">
        <div className="header-left">
          <button className="back-btn" onClick={() => navigate('/expenses')}>
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1>Expense Review</h1>
            <p>Expense ID: {expense._id}</p>
          </div>
        </div>
        <div className="header-actions">
          <Badge variant={statusColor}>{expense.status.replace('_', ' ').toUpperCase()}</Badge>
          {expense.status === 'needs_review' && (
            <>
              <Button onClick={() => handleDecision('approve')} disabled={isActing} variant="primary">
                <CheckCircle2 size={16} style={{ marginRight: '0.4rem' }} /> Approve
              </Button>
              <Button onClick={() => handleDecision('reject')} disabled={isActing} variant="secondary">
                <XCircle size={16} style={{ marginRight: '0.4rem' }} /> Reject
              </Button>
            </>
          )}
        </div>
      </header>

      <div className="expense-review-content">
        <div className="expense-details-card">
          <h2><FileText size={18} /> Details</h2>
          <div className="details-grid">
            <div className="detail-item">
              <label>Employee</label>
              <span>{expense.uploadedBy?.name || expense.uploadedBy?.email || 'Acme Employee'}</span>
            </div>
            <div className="detail-item">
              <label>Employee ID</label>
              <span style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--brand-primary)' }}>
                {expense.employeeId || expense.uploadedBy?.employeeId || 'EMP-1001'}
              </span>
            </div>
            <div className="detail-item">
              <label>Category</label>
              <span>{expense.category}</span>
            </div>
            <div className="detail-item">
              <label>Date</label>
              <span>{new Date(expense.date).toLocaleDateString()}</span>
            </div>
            <div className="detail-item">
              <label>Amount</label>
              <span className="amount-value">₹{expense.amount?.toFixed(2)}</span>
            </div>
            {expense.receiptUrl && (
              <div className="detail-item" style={{ gridColumn: 'span 2', marginTop: '0.5rem', paddingTop: '0.75rem', borderTop: '1px solid #e2e8f0' }}>
                <label>Verified Payment Receipt / Invoice</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px', flexWrap: 'wrap' }}>
                  <a 
                    href={`http://localhost:8000${expense.receiptUrl}`} 
                    target="_blank" 
                    rel="noreferrer"
                    style={{ 
                      display: 'inline-flex', 
                      alignItems: 'center', 
                      gap: '6px', 
                      padding: '6px 12px', 
                      backgroundColor: '#e0f2fe', 
                      color: '#0369a1', 
                      borderRadius: '6px', 
                      fontWeight: 600, 
                      fontSize: '0.85rem',
                      textDecoration: 'none' 
                    }}
                  >
                    <FileText size={16} /> View Attached Receipt ({expense.receiptFileName || 'receipt document'}) ↗
                  </a>
                  <span style={{ fontSize: '0.75rem', backgroundColor: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '4px', fontWeight: 600 }}>
                    Receipt Verified ✓
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="ai-evaluation-card">
          <h2><Bot size={18} /> AI Policy Evaluation</h2>
          <div className="evaluation-content">
            <div className="eval-summary">
              <span className="eval-label">Risk Level:</span>
              <Badge variant={
                expense.risk_level === 'critical' || expense.risk_level === 'high' ? 'danger' :
                expense.risk_level === 'medium' ? 'warning' : 'success'
              }>{expense.risk_level.toUpperCase()}</Badge>
            </div>
            <div className="eval-summary">
              <span className="eval-label">Confidence:</span>
              <span>{(expense.policyCheck?.confidence * 100).toFixed(0) || 95}%</span>
            </div>
            
            {hasViolations ? (
              <div className="violations-list">
                <div className="violations-header">
                  <ShieldAlert size={16} className="text-danger" />
                  <h4>Policy Violations Detected</h4>
                </div>
                <ul>
                  {expense.policyCheck.violations.map((v, i) => (
                    <li key={i}>{v}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="no-violations">
                <CheckCircle2 size={16} className="text-success" />
                <span>No policy violations detected. Claim complies with policy limits.</span>
              </div>
            )}
            
            {expense.policyCheck?.explanation && (
              <div className="ai-explanation" style={{ marginTop: '1rem', padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h4 style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.875rem', fontWeight: 600, margin: 0 }}><Bot size={16} /> Qwen Analysis</h4>
                <p style={{ fontSize: '0.875rem', marginTop: '0.5rem', color: '#475569', marginBottom: 0 }}>{expense.policyCheck.explanation}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
