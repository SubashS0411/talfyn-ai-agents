import React, { useState, useEffect } from 'react';
import './Dashboard.css';
import { FileText, AlertTriangle, Clock, Activity } from 'lucide-react';

const StatCard = ({ title, value, icon, trend }) => (
  <div className="stat-card">
    <div className="stat-header">
      <span className="stat-title">{title}</span>
      <span className="stat-icon">{icon}</span>
    </div>
    <div className="stat-value">{value}</div>
    {trend && <div className={`stat-trend ${trend.type}`}>{trend.text}</div>}
  </div>
);

export const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchStats = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      if (!token) {
        window.location.href = '/login';
        return;
      }
      const res = await fetch('http://localhost:8000/api/dashboard/stats', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          const errData = await res.json().catch(() => ({}));
          if (res.status === 401 || errData.error === 'Invalid token.' || errData.error === 'Invalid or expired token.') {
            localStorage.removeItem('token');
            localStorage.removeItem('talfyn_token');
            localStorage.removeItem('talfyn_role');
            window.location.href = '/login';
            return;
          }
          throw new Error(errData.error || 'Access forbidden');
        }
        if (res.status === 404) {
          // Default zero state when backend route is not implemented
          setStats({
            pendingApprovals: 0,
            invoicesProcessed: 0,
            riskAlerts: 0,
            aiTasksRunning: 0
          });
          return;
        }
        throw new Error('Failed to fetch dashboard stats');
      }
      const data = await res.json();
      setStats(data);
    } catch (err) {
      console.error(err);
      setError('Could not load dashboard stats. Backend service might be unavailable.');
      // Set to 0 if there's an error so the UI still renders
      setStats({
        pendingApprovals: 0,
        invoicesProcessed: 0,
        riskAlerts: 0,
        aiTasksRunning: 0
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return (
    <div className="dashboard-page">
      <header className="page-header">
        <h1>Company Dashboard</h1>
        <p>Welcome back! Here's what's happening with your finances today.</p>
      </header>

      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading your dashboard...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)', marginBottom: '1.5rem' }}>
          {error}
        </div>
      ) : null}

      <section className="stats-grid">
        <StatCard 
          title="Pending Approvals" 
          value={stats ? stats.pendingApprovals : '-'} 
          icon={<Clock size={20} color="var(--brand-primary)" />} 
          trend={{type: 'neutral', text: 'Upcoming AI integration'}}
        />
        <StatCard 
          title="Invoices Processed" 
          value={stats ? stats.invoicesProcessed : '-'} 
          icon={<FileText size={20} color="var(--success-color)" />} 
          trend={{type: 'neutral', text: 'Upcoming AI integration'}}
        />
        <StatCard 
          title="Risk Alerts" 
          value={stats ? stats.riskAlerts : '-'} 
          icon={<AlertTriangle size={20} color="var(--error-color)" />} 
          trend={{type: 'neutral', text: 'Upcoming AI integration'}}
        />
        <StatCard 
          title="AI Tasks Running" 
          value={stats ? stats.aiTasksRunning : '-'} 
          icon={<Activity size={20} color="#8b5cf6" />} 
          trend={{type: 'neutral', text: 'Upcoming AI integration'}}
        />
      </section>

      <section className="recent-activity">
        <h2>Attention Required</h2>
        <div className="activity-card">
          <div className="empty-state">
             <p>No immediate actions required. Your AI agents are monitoring the incoming data.</p>
          </div>
        </div>
      </section>
    </div>
  );
};
