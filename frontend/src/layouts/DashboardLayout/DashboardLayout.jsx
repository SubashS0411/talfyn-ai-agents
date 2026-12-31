import React from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { Sidebar } from '../../components/Sidebar/Sidebar';
import './DashboardLayout.css';

export const DashboardLayout = () => {
  const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
  const role = localStorage.getItem('talfyn_role') || 'Company Admin';
  const email = localStorage.getItem('talfyn_email') || 'alex.vance@acmecorp.com';

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (role === 'Super Admin') {
    return <Navigate to="/admin/dashboard" replace />;
  }

  return (
    <div className="dashboard-layout">
      <Sidebar />
      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="topbar-context">
            <span className="topbar-brand">Talfyn AI</span>
            <span className="topbar-divider">/</span>
            <span className="topbar-section">Financial Intelligence Hub</span>
          </div>
          <div className="topbar-user">
            <div className="topbar-user-meta">
              <span className="topbar-user-name">Alex Vance</span>
              <span className="topbar-user-role">{role}</span>
            </div>
            <div className="user-avatar" title={`${email} (${role})`}>AV</div>
          </div>
        </header>
        <div className="dashboard-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
};
