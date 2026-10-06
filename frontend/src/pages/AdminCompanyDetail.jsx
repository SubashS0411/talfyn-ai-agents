import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, Users, FileText, CreditCard, ShieldAlert, CheckCircle2, XCircle, Settings } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Badge } from '../components/Badge/Badge';
import { showToast } from '../components/Toast/Toast';
import './AdminCompanyDetail.css';

export const AdminCompanyDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isToggling, setIsToggling] = useState(false);

  const fetchCompanyDetails = async () => {
    try {
      setIsLoading(true);
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/admin/companies/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to load company details');
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanyDetails();
  }, [id]);

  const toggleSuspend = async () => {
    if (!window.confirm(`Are you sure you want to ${data.company.status === 'suspended' ? 'activate' : 'suspend'} this company?`)) return;
    setIsToggling(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/admin/companies/${id}/suspend`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to toggle status');
      showToast('success', 'Status Updated', 'Company status has been successfully toggled.');
      fetchCompanyDetails();
    } catch (err) {
      showToast('error', 'Error', err.message);
    } finally {
      setIsToggling(false);
    }
  };

  if (isLoading) return <div className="admin-loading">Loading company details...</div>;
  if (error) return <div className="admin-error">{error}</div>;
  if (!data) return null;

  const { company, users, stats } = data;

  return (
    <div className="admin-company-detail">
      <header className="detail-header">
        <div className="header-left">
          <button className="back-btn" onClick={() => navigate('/admin/companies')}>
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1>{company.name}</h1>
            <p className="company-id">{company.companyIdString}</p>
          </div>
        </div>
        <div className="header-actions">
          <Badge variant={company.status === 'active' ? 'success' : 'danger'}>
            {company.status.toUpperCase()}
          </Badge>
          <Button 
            variant={company.status === 'suspended' ? 'primary' : 'secondary'} 
            onClick={toggleSuspend}
            disabled={isToggling}
          >
            {company.status === 'suspended' ? 'Activate Company' : 'Suspend Company'}
          </Button>
        </div>
      </header>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon"><Users size={20} /></div>
          <div className="stat-info">
            <span className="stat-value">{stats.totalUsers} / {company.max_employees}</span>
            <span className="stat-label">Total Users</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon"><FileText size={20} /></div>
          <div className="stat-info">
            <span className="stat-value">{stats.invoicesProcessed}</span>
            <span className="stat-label">Invoices Processed</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon"><CreditCard size={20} /></div>
          <div className="stat-info">
            <span className="stat-value">{stats.expensesProcessed}</span>
            <span className="stat-label">Expenses Processed</span>
          </div>
        </div>
      </div>

      <div className="content-section">
        <h2>Company Users</h2>
        {users.length === 0 ? (
          <p className="empty-text">No users found in this company.</p>
        ) : (
          <div className="table-responsive">
            <table className="users-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u._id}>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td>
                      <Badge variant={u.role === 'Company Admin' ? 'primary' : 'default'}>{u.role}</Badge>
                    </td>
                    <td>
                      <Badge variant={u.status === 'active' ? 'success' : 'danger'}>{u.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
