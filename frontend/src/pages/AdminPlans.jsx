import React, { useState, useEffect } from 'react';
import { CreditCard, Plus, Edit2, Trash2 } from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Button } from '../components/Button/Button';
import { Modal } from '../components/Modal/Modal';
import { Input } from '../components/Input/Input';
import { showToast } from '../components/Toast/Toast';

export const AdminPlans = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' | 'edit'
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [planForm, setPlanForm] = useState({
    name: '',
    price: '',
    subscribers: 0,
    features: ''
  });

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/admin/plans', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        if (res.status === 404) {
          setData([]);
          return;
        }
        throw new Error('Failed to fetch data');
      }
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error(err);
      setError('Could not load data. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenAddModal = () => {
    setModalMode('add');
    setSelectedPlanId(null);
    setPlanForm({
      name: '',
      price: '',
      subscribers: 0,
      features: ''
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (plan) => {
    setModalMode('edit');
    setSelectedPlanId(plan.id || plan._id);
    setPlanForm({
      name: plan.name,
      price: plan.price.toString(),
      subscribers: plan.subscribers || 0,
      features: Array.isArray(plan.features) ? plan.features.join('\n') : ''
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!planForm.name || planForm.price === '') {
      showToast('error', 'Validation Error', 'Plan name and price are required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const featuresArray = planForm.features
        .split('\n')
        .map(f => f.trim())
        .filter(Boolean);

      const payload = {
        name: planForm.name,
        price: parseFloat(planForm.price),
        subscribers: parseInt(planForm.subscribers, 10) || 0,
        features: featuresArray
      };

      const url = modalMode === 'edit'
        ? `http://localhost:8000/api/admin/plans/${selectedPlanId}`
        : 'http://localhost:8000/api/admin/plans';

      const method = modalMode === 'edit' ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || `Failed to ${modalMode} plan`);
      }

      showToast(
        'success',
        modalMode === 'edit' ? 'Plan Updated' : 'Plan Created',
        `Plan "${planForm.name}" has been successfully saved.`
      );

      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      showToast('error', 'Error', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeletePlan = async () => {
    if (!window.confirm(`Are you sure you want to delete the plan "${planForm.name}"?`)) {
      return;
    }

    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch(`http://localhost:8000/api/admin/plans/${selectedPlanId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to delete plan');
      }

      showToast('success', 'Plan Deleted', 'The subscription plan has been removed.');
      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      showToast('error', 'Delete Failed', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Plans & Usage</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Manage subscription plans and monitor platform-level usage.</p>
        </div>
        <Button onClick={handleOpenAddModal}>
          <Plus size={18} style={{ marginRight: '0.5rem' }} />
          Add Plan
        </Button>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading plans...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : data.length === 0 ? (
        <EmptyState 
          icon={CreditCard}
          title="No Plans Found"
          description="There are currently no pricing plans configured."
          action={<Button onClick={handleOpenAddModal}>Create First Plan</Button>}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
          {data.map(plan => (
            <div key={plan.id || plan._id} className="card" style={{ padding: '1.5rem', backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 600 }}>{plan.name}</h3>
                  <span className="badge badge-primary">{plan.subscribers} Subs</span>
                </div>
                <div style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '1.25rem', color: 'var(--brand-primary)' }}>
                  ${plan.price}<span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', fontWeight: 400 }}>/mo</span>
                </div>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, marginBottom: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {plan.features.map((feature, idx) => (
                    <li key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--brand-success)', marginTop: '2px', flexShrink: 0 }}><polyline points="20 6 9 17 4 12"></polyline></svg>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Button 
                variant="primary" 
                onClick={() => handleOpenEditModal(plan)} 
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
              >
                <Edit2 size={16} />
                Edit Plan
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Plan Modal */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={modalMode === 'edit' ? `Edit Plan: ${planForm.name}` : 'Create Subscription Plan'}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Input 
            label="Plan Name" 
            required 
            value={planForm.name} 
            onChange={e => setPlanForm({ ...planForm, name: e.target.value })} 
            placeholder="e.g. Professional Tier"
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <Input 
              label="Price ($ / month)" 
              type="number" 
              required 
              min={0}
              value={planForm.price} 
              onChange={e => setPlanForm({ ...planForm, price: e.target.value })} 
              placeholder="e.g. 199"
            />
            <Input 
              label="Active Subscribers" 
              type="number" 
              min={0}
              value={planForm.subscribers} 
              onChange={e => setPlanForm({ ...planForm, subscribers: e.target.value })} 
              placeholder="0"
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.35rem' }}>
              Features & Inclusions (one per line)
            </label>
            <textarea 
              value={planForm.features}
              onChange={e => setPlanForm({ ...planForm, features: e.target.value })}
              placeholder="Unlimited Invoices&#10;Up to 50 users&#10;Advanced Fraud Detection&#10;Priority Email Support"
              rows={5}
              style={{ width: '100%', padding: '0.625rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', fontFamily: 'inherit', fontSize: '0.875rem' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
            {modalMode === 'edit' ? (
              <Button 
                variant="ghost" 
                type="button" 
                onClick={handleDeletePlan}
                disabled={isSubmitting}
                style={{ color: '#ef4444', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <Trash2 size={16} /> Delete Plan
              </Button>
            ) : <div />}

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : (modalMode === 'edit' ? 'Save Changes' : 'Create Plan')}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
