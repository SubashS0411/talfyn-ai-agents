import React from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { AdminSidebar } from '../../components/AdminSidebar/AdminSidebar';
import './AdminLayout.css';

export const AdminLayout = () => {
  // Simple role check for routing purposes
  const role = localStorage.getItem('talfyn_role');
  if (role !== 'Super Admin') {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="admin-layout">
      <AdminSidebar />
      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-title">Platform Operations</div>
          <div className="admin-topbar-user">
             <div className="admin-avatar">SA</div>
          </div>
        </header>
        <div className="admin-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
};
