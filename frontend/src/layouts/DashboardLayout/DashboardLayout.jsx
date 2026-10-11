import React from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { Sidebar } from '../../components/Sidebar/Sidebar';
import './DashboardLayout.css';

export const DashboardLayout = () => {
  const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
  const role = localStorage.getItem('talfyn_role');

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
          <div className="topbar-search">
             <input type="text" placeholder="Search..." className="search-input" />
          </div>
          <div className="topbar-user">
             <div className="user-avatar">AD</div>
          </div>
        </header>
        <div className="dashboard-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
};
