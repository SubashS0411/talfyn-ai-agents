import React, { useState, useEffect } from 'react';
import { Plus, Users } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Table } from '../components/Table/Table';
import { Modal } from '../components/Modal/Modal';
import { Input } from '../components/Input/Input';
import { Badge } from '../components/Badge/Badge';
import { showToast } from '../components/Toast/Toast';
import { EmptyState } from '../components/EmptyState/EmptyState';

export const Team = () => {
  const [employees, setEmployees] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [usageInfo, setUsageInfo] = useState({ current: 0, max: 0 });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });

  const fetchEmployees = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      
      const res = await fetch('http://localhost:8000/api/company/employees', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!res.ok) throw new Error('Failed to fetch employees');
      
      const data = await res.json();
      setEmployees(data.employees);
      setUsageInfo({ current: data.currentCount, max: data.maxCount });
    } catch (err) {
      console.error(err);
      setError('Could not load team data. Backend might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/company/employees', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to create employee');
      }
      
      setIsModalOpen(false);
      setFormData({ name: '', email: '', password: '' });
      fetchEmployees(); // Refresh
    } catch (err) {
      alert(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/company/employees/${userId}/role`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ role: newRole })
      });
      
      if (!res.ok) throw new Error('Failed to update role');
      
      showToast('success', 'Role Updated', 'The employee role has been successfully changed.');
      fetchEmployees();
    } catch (err) {
      showToast('error', 'Error', err.message);
    }
  };

  const columns = [
    { header: 'Name', accessor: 'name' },
    { header: 'Email', accessor: 'email' },
    { header: 'Role', render: (row) => <Badge variant={row.role === 'Company Admin' ? 'primary' : 'default'}>{row.role}</Badge> },
    { header: 'Status', render: (row) => <Badge variant={row.status === 'active' ? 'success' : 'danger'}>{row.status || 'Active'}</Badge> },
    { 
      header: 'Actions', 
      render: (row) => (
        <select 
          value={row.role} 
          onChange={(e) => handleRoleChange(row._id, e.target.value)}
          style={{ padding: '0.4rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', outline: 'none' }}
        >
          <option value="Employee">Employee</option>
          <option value="Company Admin">Company Admin</option>
          <option value="Manager">Manager</option>
        </select>
      ) 
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Team Management</h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            Manage your company employees ({usageInfo.current}/{usageInfo.max} seats used).
          </p>
        </div>
        <Button onClick={() => setIsModalOpen(true)} disabled={usageInfo.current >= usageInfo.max && usageInfo.max > 0}>
          <Plus size={18} style={{ marginRight: '0.5rem' }} />
          Add Employee
        </Button>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading team...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : employees.length === 0 ? (
        <EmptyState 
          icon={Users}
          title="No Team Members"
          description="You haven't added any employees to your organization yet."
          action={<Button onClick={() => setIsModalOpen(true)}>Add Employee Now</Button>}
        />
      ) : (
        <Table columns={columns} data={employees} />
      )}

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add New Employee">
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ backgroundColor: '#eff6ff', padding: '1rem', borderRadius: 'var(--radius-md)', color: '#1e40af', fontSize: '0.875rem', marginBottom: '0.5rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <Users size={18} />
            <span>You have {usageInfo.max - usageInfo.current} available employee seats remaining on your plan.</span>
          </div>
          
          <Input label="Full Name" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
          <Input label="Email Address" type="email" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
          <Input label="Temporary Password" type="password" required value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
          
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1.5rem' }}>
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Adding...' : 'Add Employee'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
