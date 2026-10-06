import React, { useState, useEffect } from 'react';
import { Users, MoreVertical } from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Badge } from '../components/Badge/Badge';
import { Button } from '../components/Button/Button';
import { Table } from '../components/Table/Table';
import { showToast } from '../components/Toast/Toast';

export const AdminUsers = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isActing, setIsActing] = useState(false);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/admin/users', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch data');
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

  const handleToggleSuspend = async (user) => {
    if (!window.confirm(`Are you sure you want to ${user.status === 'suspended' ? 'activate' : 'suspend'} ${user.name}?`)) return;
    
    setIsActing(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/admin/users/${user._id}/suspend`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to update status');
      showToast('success', 'Status Updated', `User ${user.status === 'suspended' ? 'activated' : 'suspended'}`);
      fetchData();
    } catch (err) {
      showToast('error', 'Error', err.message);
    } finally {
      setIsActing(false);
    }
  };

  const columns = [
    { header: 'Name', accessor: 'name' },
    { header: 'Email', accessor: 'email' },
    { header: 'Company', accessor: 'companyName' },
    { header: 'Role', render: (row) => <Badge variant={row.role === 'Company Admin' ? 'primary' : 'default'}>{row.role}</Badge> },
    { header: 'Status', render: (row) => <Badge variant={row.status === 'active' ? 'success' : 'danger'}>{row.status}</Badge> },
    { 
      header: 'Action', 
      render: (row) => (
        <Button 
          variant="secondary" 
          disabled={isActing}
          onClick={() => handleToggleSuspend(row)}
        >
          {row.status === 'suspended' ? 'Activate' : 'Suspend'}
        </Button>
      ) 
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Platform Users</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Manage users across all companies.</p>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : data.length === 0 ? (
        <EmptyState 
          icon={Users}
          title="No Users Found"
          description="There are currently no users on the platform."
        />
      ) : (
        <Table columns={columns} data={data} />
      )}
    </div>
  );
};
