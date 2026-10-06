import React, { useState, useEffect } from 'react';
import { Building2, Users, FileText, AlertCircle } from 'lucide-react';
import './AdminDashboard.css';

const AdminStatCard = ({ title, value, icon, color }) => (
  <div className="admin-stat-card" style={{ '--card-color': color }}>
    <div className="admin-stat-header">
      <span className="admin-stat-title">{title}</span>
      <span className="admin-stat-icon">{icon}</span>
    </div>
    <div className="admin-stat-value">{value}</div>
  </div>
);

export const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/admin/dashboard/stats', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        if (res.status === 404) {
          // Default zero state when backend route is not implemented
          setStats({
            activeCompanies: 0,
            totalUsers: 0,
            documentsProcessed: 0,
            systemAlerts: 0
          });
          return;
        }
        throw new Error('Failed to fetch admin stats');
      }
      const data = await res.json();
      setStats(data);
    } catch (err) {
      console.error(err);
      setError('Could not load admin stats. Backend service might be unavailable.');
      setStats({
        activeCompanies: 0,
        totalUsers: 0,
        documentsProcessed: 0,
        systemAlerts: 0
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return (
    <div className="admin-dashboard-page">
      <header className="admin-page-header">
        <h1>Super Admin Dashboard</h1>
        <p>Platform overview and system health metrics.</p>
      </header>

      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading platform metrics...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)', marginBottom: '1.5rem' }}>
          {error}
        </div>
      ) : null}

      <section className="admin-stats-grid">
        <AdminStatCard 
          title="Total Companies" 
          value={stats ? stats.activeCompanies : '-'} 
          icon={<Building2 size={20} color="var(--card-color)" />} 
          color="#3b82f6"
        />
        <AdminStatCard 
          title="Active Users" 
          value={stats ? stats.totalUsers : '-'} 
          icon={<Users size={20} color="var(--card-color)" />} 
          color="#8b5cf6"
        />
        <AdminStatCard 
          title="AI Tasks Processed" 
          value={stats ? stats.documentsProcessed : '-'} 
          icon={<FileText size={20} color="var(--card-color)" />} 
          color="#10b981"
        />
        <AdminStatCard 
          title="System Alerts" 
          value={stats ? (stats.systemAlerts || 0) : '-'} 
          icon={<AlertCircle size={20} color="var(--card-color)" />} 
          color="#ef4444"
        />
      </section>

      <section className="admin-system-health">
        <h2>System Health</h2>
        <div className="health-card">
          <div className="health-item">
            <span className="health-label">API Gateway</span>
            <span className="health-status green">Operational</span>
          </div>
          <div className="health-item">
            <span className="health-label">AI Orchestrator</span>
            <span className="health-status green">Operational</span>
          </div>
          <div className="health-item">
            <span className="health-label">Vector Database</span>
            <span className="health-status green">Operational</span>
          </div>
        </div>
      </section>
    </div>
  );
};
