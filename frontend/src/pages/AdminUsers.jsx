import React, { useState, useEffect } from 'react';
import { Users, UserPlus, Shield, Check } from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Badge } from '../components/Badge/Badge';
import { Button } from '../components/Button/Button';
import { Table } from '../components/Table/Table';
import { Modal } from '../components/Modal/Modal';
import { Input } from '../components/Input/Input';
import { showToast } from '../components/Toast/Toast';

export const AdminUsers = () => {
  const [data, setData] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isActing, setIsActing] = useState(false);

  // Invite Modal State
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Employee');
  const [inviteCompany, setInviteCompany] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Role Edit State
  const [selectedUser, setSelectedUser] = useState(null);
  const [newRole, setNewRole] = useState('');

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const headers = { 'Authorization': `Bearer ${token}` };

      const [usersRes, compRes] = await Promise.all([
        fetch('http://localhost:8000/api/admin/users', { headers }),
        fetch('http://localhost:8000/api/admin/companies', { headers })
      ]);

      if (!usersRes.ok) throw new Error('Failed to fetch data');
      const json = await usersRes.json();
      setData(json);

      if (compRes.ok) {
        const comps = await compRes.json();
        setCompanies(comps);
        if (comps.length > 0) setInviteCompany(comps[0]._id);
      }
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
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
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

  const handleInviteUser = async (e) => {
    e.preventDefault();
    if (!inviteName || !inviteEmail) return;
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: inviteName,
          email: inviteEmail,
          role: inviteRole,
          company_id: inviteCompany || null
        })
      });
      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || 'Failed to create user');
      }
      showToast('success', 'User Invited', `Invitation sent to ${inviteEmail}`);
      setIsInviteOpen(false);
      setInviteName('');
      setInviteEmail('');
      fetchData();
    } catch (err) {
      showToast('error', 'Error', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRoleChange = async () => {
    if (!selectedUser || !newRole) return;
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch(`http://localhost:8000/api/admin/users/${selectedUser._id}/role`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ role: newRole })
      });
      if (!res.ok) throw new Error('Failed to update user role');
      showToast('success', 'Role Updated', `${selectedUser.name} is now ${newRole}`);
      setSelectedUser(null);
      fetchData();
    } catch (err) {
      showToast('error', 'Error', err.message);
    }
  };

  const columns = [
    { header: 'Name', accessor: 'name' },
    { header: 'Email', accessor: 'email' },
    { header: 'Company', accessor: 'companyName' },
    { 
      header: 'Role', 
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Badge variant={row.role === 'Super Admin' ? 'danger' : row.role === 'Company Admin' ? 'primary' : 'default'}>
            {row.role}
          </Badge>
          <Button 
            variant="ghost" 
            style={{ padding: '0.2rem 0.4rem', fontSize: '0.75rem' }} 
            onClick={() => { setSelectedUser(row); setNewRole(row.role); }}
          >
            Edit
          </Button>
        </div>
      ) 
    },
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
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Platform Users</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Manage roles, company assignments, and user access across all organizations.</p>
        </div>
        <Button onClick={() => setIsInviteOpen(true)}>
          <UserPlus size={18} style={{ marginRight: '0.5rem' }} />
          Invite User
        </Button>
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

      {/* Invite User Modal */}
      <Modal isOpen={isInviteOpen} onClose={() => setIsInviteOpen(false)} title="Invite New Platform User">
        <form onSubmit={handleInviteUser} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Input 
            label="Full Name" 
            required 
            value={inviteName} 
            onChange={e => setInviteName(e.target.value)} 
            placeholder="John Doe" 
          />
          <Input 
            label="Corporate Email" 
            type="email" 
            required 
            value={inviteEmail} 
            onChange={e => setInviteEmail(e.target.value)} 
            placeholder="user@company.com" 
          />
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.35rem' }}>Role</label>
            <select 
              value={inviteRole} 
              onChange={e => setInviteRole(e.target.value)}
              style={{ width: '100%', padding: '0.625rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}
            >
              <option value="Employee">Employee (Standard Access)</option>
              <option value="Company Admin">Company Admin (Full Org Access)</option>
              <option value="Super Admin">Super Admin (Platform Operator)</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.35rem' }}>Assigned Organization</label>
            <select 
              value={inviteCompany} 
              onChange={e => setInviteCompany(e.target.value)}
              style={{ width: '100%', padding: '0.625rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}
            >
              <option value="">No Company (Super Admin only)</option>
              {companies.map(c => (
                <option key={c._id} value={c._id}>{c.name} ({c.companyIdString})</option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
            <Button variant="secondary" type="button" onClick={() => setIsInviteOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Inviting...' : 'Create & Invite'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Role Change Modal */}
      <Modal isOpen={!!selectedUser} onClose={() => setSelectedUser(null)} title={`Change Role: ${selectedUser?.name}`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Select a new access tier for <strong>{selectedUser?.email}</strong>.
          </p>
          <div>
            <select 
              value={newRole} 
              onChange={e => setNewRole(e.target.value)}
              style={{ width: '100%', padding: '0.625rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}
            >
              <option value="Employee">Employee</option>
              <option value="Company Admin">Company Admin</option>
              <option value="Super Admin">Super Admin</option>
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
            <Button variant="secondary" onClick={() => setSelectedUser(null)}>Cancel</Button>
            <Button onClick={handleRoleChange}>Update Role</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
