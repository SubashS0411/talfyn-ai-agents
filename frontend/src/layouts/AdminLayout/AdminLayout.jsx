import React from 'react';
import { Outlet, Navigate, useNavigate } from 'react-router-dom';
import { AdminSidebar } from '../../components/AdminSidebar/AdminSidebar';
import { showToast } from '../../components/Toast/Toast';
import { LogOut, ShieldCheck } from 'lucide-react';
import './AdminLayout.css';

export const AdminLayout = () => {
  const navigate = useNavigate();

  // Simple role check for routing purposes
  const role = localStorage.getItem('talfyn_role');
  if (role !== 'Super Admin') {
    return <Navigate to="/login" replace />;
  }

  const email = localStorage.getItem('talfyn_email') || 'admin@talfyn.ai';

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('talfyn_token');
    localStorage.removeItem('talfyn_role');
    localStorage.removeItem('talfyn_company_id');
    localStorage.removeItem('talfyn_email');
    showToast('info', 'Logged Out', 'You have been safely signed out.');
    navigate('/login');
  };

  return (
    <div className="admin-layout">
      <AdminSidebar />
      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-title">Platform Operations</div>
          <div className="admin-topbar-user" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem' }}>
              <ShieldCheck size={16} color="var(--brand-primary)" />
              <span style={{ fontWeight: 600 }}>Super Admin</span>
              <span style={{ color: 'var(--text-secondary)' }}>({email})</span>
            </div>
            <div className="admin-avatar">SA</div>
            <button 
              onClick={handleLogout}
              className="btn btn-ghost btn-sm"
              title="Sign out of Super Admin"
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-secondary)', cursor: 'pointer', padding: '0.35rem 0.65rem' }}
            >
              <LogOut size={16} />
              <span>Logout</span>
            </button>
          </div>
        </header>
        <div className="admin-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
};
