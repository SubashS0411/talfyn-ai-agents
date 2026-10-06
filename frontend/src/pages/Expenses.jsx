import React, { useState, useEffect } from 'react';
import { Upload, Receipt } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Table } from '../components/Table/Table';
import { Badge } from '../components/Badge/Badge';
import { Modal } from '../components/Modal/Modal';
import { Input } from '../components/Input/Input';
import { EmptyState } from '../components/EmptyState/EmptyState';

export const Expenses = () => {
  const [expenses, setExpenses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({ category: '', amount: '', date: '' });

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

  useEffect(() => {
    fetchExpenses();
  }, []);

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
      fetchExpenses();
    } catch (err) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusVariant = (status) => {
    const s = status.toLowerCase();
    if (s.includes('approve')) return 'success';
    if (s.includes('reject')) return 'danger';
    if (s.includes('pending') || s.includes('review')) return 'warning';
    return 'default';
  };

  const columns = [
    { header: 'Expense ID', accessor: 'id', render: (row) => <a href={`/expenses/${row.id}`} style={{ fontWeight: 600 }}>{row.id.substring(0,8)}...</a> },
    { header: 'Employee', accessor: 'employee' },
    { header: 'Category', accessor: 'category' },
    { header: 'Amount', accessor: 'amount' },
    { header: 'Date', accessor: 'date' },
    { header: 'Status', render: (row) => <Badge variant={getStatusVariant(row.status)}>{row.status}</Badge> },
    { header: 'Action', render: (row) => <Button variant="secondary" onClick={() => window.location.href=`/expenses/${row.id}`}>Review</Button> },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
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

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Submit New Expense">
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Input label="Category (e.g. Travel, Meals, Office Supplies)" required value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} />
          <Input label="Amount (₹)" type="number" step="0.01" required value={formData.amount} onChange={e => setFormData({...formData, amount: e.target.value})} />
          <Input label="Date" type="date" required value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} />
          
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1.5rem' }}>
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Submitting...' : 'Submit Expense'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
