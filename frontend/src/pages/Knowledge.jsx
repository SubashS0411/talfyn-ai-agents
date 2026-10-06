import React, { useState, useEffect } from 'react';
import { BookOpen, Plus, Trash2, FileText, AlertCircle } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Modal } from '../components/Modal/Modal';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { showToast } from '../components/Toast/Toast';
import './Knowledge.css';

export const Knowledge = () => {
  const [policies, setPolicies] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newPolicyName, setNewPolicyName] = useState('');
  const [newPolicyContent, setNewPolicyContent] = useState('');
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
      showToast('error', 'Name and content are required');
      return;
    }

    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/knowledge', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ name: newPolicyName, content: newPolicyContent, force: forceOverride })
      });

      if (res.ok) {
        showToast('success', 'Policy Created', 'The AI will now use this rule for evaluations.');
        setIsModalOpen(false);
        setNewPolicyName('');
        setNewPolicyContent('');
        fetchPolicies();
      } else if (res.status === 409) {
        // Conflict detected
        const conflictData = await res.json();
        if (window.confirm(`AI CONFLICT DETECTED!\n\n${conflictData.conflict_reason}\n\nDo you want to override and save anyway?`)) {
          handleCreatePolicy(null, true);
        }
      } else {
        const data = await res.json();
        throw new Error(data.error || 'Failed to create policy');
      }
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this policy? The AI will no longer use it.')) return;
    
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch(`http://localhost:8000/api/knowledge/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (res.ok) {
        showToast('success', 'Policy Deleted');
        fetchPolicies();
      } else {
        throw new Error('Failed to delete policy');
      }
    } catch (err) {
      showToast('error', err.message);
    }
  };

  return (
    <div className="knowledge-page">
      <header className="knowledge-header">
        <div>
          <h1>Knowledge & Policies</h1>
          <p>Define rules and policies the AI will use to evaluate expenses and invoices.</p>
        </div>
        <Button onClick={() => setIsModalOpen(true)}>
          <Plus size={16} style={{ marginRight: '0.4rem' }} /> Add Rule
        </Button>
      </header>

      {isLoading ? (
        <div className="loading-state">Loading policies...</div>
      ) : policies.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No Policies Defined"
          description="Add text rules (like 'Max hotel spend is ₹5000/night') that the AI will use to automatically flag violations in expenses and invoices."
          action={{
            label: 'Add First Rule',
            onClick: () => setIsModalOpen(true)
          }}
        />
      ) : (
        <div className="policies-grid">
          {policies.map(policy => (
            <div key={policy._id} className="policy-card">
              <div className="policy-card-header">
                <div className="policy-title-wrap">
                  <FileText size={18} className="policy-icon" />
                  <h3>{policy.name}</h3>
                </div>
                <button onClick={() => handleDelete(policy._id)} className="delete-policy-btn" title="Delete Policy">
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="policy-card-body">
                <p>{policy.content}</p>
              </div>
              <div className="policy-card-footer">
                Added {new Date(policy.createdAt).toLocaleDateString()}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add AI Rule or Policy">
        <form onSubmit={handleCreatePolicy} className="policy-form">
          <div className="form-group">
            <label>Rule Name</label>
            <input 
              type="text" 
              placeholder="e.g. Travel Policy - Hotel Limits" 
              value={newPolicyName}
              onChange={e => setNewPolicyName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Rule Definition (Prompt Context)</label>
            <div className="ai-hint">
              <AlertCircle size={14} />
              <span>Write this as if instructing a human reviewer. The AI will strictly follow these instructions.</span>
            </div>
            <textarea 
              placeholder="e.g. Employees are allowed to spend a maximum of ₹5000 per night on hotels. Any amount above this must be flagged as a violation." 
              value={newPolicyContent}
              onChange={e => setNewPolicyContent(e.target.value)}
              rows={5}
              required
            />
          </div>
          <div className="form-actions">
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Rule'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
