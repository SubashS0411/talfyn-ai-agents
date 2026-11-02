import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Users, FileText, AlertCircle, Bot, Activity, Cpu, CheckCircle2, ArrowRight } from 'lucide-react';
import { Badge } from '../components/Badge/Badge';
import { Button } from '../components/Button/Button';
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
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [agents, setAgents] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [health, setHealth] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboardData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const headers = { 'Authorization': `Bearer ${token}` };

      const [statsRes, agentsRes, activityRes, healthRes] = await Promise.all([
        fetch('http://localhost:8000/api/admin/dashboard/stats', { headers }),
        fetch('http://localhost:8000/api/admin/agents', { headers }),
        fetch('http://localhost:8000/api/admin/ai-activity', { headers }),
        fetch('http://localhost:8000/api/admin/system-health', { headers })
      ]);

      if (statsRes.ok) setStats(await statsRes.json());
      if (agentsRes.ok) setAgents(await agentsRes.json());
      if (activityRes.ok) {
        const act = await activityRes.json();
        setRecentActivity(act.slice(0, 5));
      }
      if (healthRes.ok) setHealth(await healthRes.json());
    } catch (err) {
      console.error(err);
      setError('Could not load complete platform metrics.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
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

      {/* AI Agents Module */}
      <section className="admin-agents-module" style={{ marginTop: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Bot size={22} color="var(--brand-primary)" />
            AI Agent Fleet Status
          </h2>
          <Button variant="ghost" onClick={() => navigate('/admin/agents')}>
            View All Agents <ArrowRight size={16} style={{ marginLeft: '0.25rem' }} />
          </Button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
          {agents.map(ag => (
            <div key={ag.id} style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>{ag.name}</span>
                <Badge variant={ag.status === 'Healthy' ? 'success' : 'warning'}>{ag.status}</Badge>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.825rem', color: 'var(--text-secondary)' }}>
                <span>Tasks Processed</span>
                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{ag.tasksProcessed.toLocaleString()}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.825rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                <span>Engine Version</span>
                <span style={{ fontFamily: 'monospace' }}>{ag.version}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Two Column Section: Recent Activity & System Health */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', marginTop: '1rem' }}>
        {/* Recent Activity Feed */}
        <section style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-lg)', padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Activity size={20} color="var(--brand-primary)" />
              Recent AI Activity Feed
            </h2>
            <Button variant="ghost" onClick={() => navigate('/admin/ai-activity')}>
              Full Log
            </Button>
          </div>
          {recentActivity.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>No recent AI operations recorded.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {recentActivity.map((act, idx) => (
                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                  <div>
                    <div style={{ fontWeight: 500, fontSize: '0.9rem' }}>{act.type}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{act.company} • {new Date(act.date).toLocaleTimeString()}</div>
                  </div>
                  <Badge variant={act.status === 'approved' ? 'success' : act.status === 'rejected' ? 'danger' : 'warning'}>
                    {act.status.toUpperCase()}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* System Health Overview */}
        <section className="admin-system-health">
          <h2 style={{ fontSize: '1.15rem', fontWeight: 600, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Cpu size={20} color="var(--brand-primary)" />
            Live System Health
          </h2>
          <div className="health-card">
            <div className="health-item">
              <span className="health-label">API Gateway & Cluster</span>
              <span className="health-status green">Operational ({health?.status || 'Active'})</span>
            </div>
            <div className="health-item">
              <span className="health-label">Uptime</span>
              <span style={{ fontWeight: 600, color: 'var(--brand-primary)' }}>{health?.uptime || '99.98%'}</span>
            </div>
            <div className="health-item">
              <span className="health-label">Server Load / Memory</span>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>{health?.serverLoad || '42%'} • {health?.memoryUsage || '3.2 GB'}</span>
            </div>
            <div className="health-item">
              <span className="health-label">DB Latency</span>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>{health?.databaseLatency || '14ms'}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
