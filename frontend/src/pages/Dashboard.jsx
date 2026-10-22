import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FileText, AlertTriangle, Clock, Activity, 
  UploadCloud, Plus, RefreshCw, ShieldCheck, 
  ArrowRight, Bot, Sparkles, CheckCircle2, 
  Landmark, CreditCard, ShieldAlert, ArrowUpRight,
  TrendingUp, Layers, Check
} from 'lucide-react';
import { Badge } from '../components/Badge/Badge';
import { Button } from '../components/Button/Button';
import './Dashboard.css';

export const Dashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [companyInfo, setCompanyInfo] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchDashboardData = async (isManualRefresh = false) => {
    try {
      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      if (!token) {
        window.location.href = '/login';
        return;
      }

      const headers = { 'Authorization': `Bearer ${token}` };

      // Concurrently fetch stats, recent invoices, and company information
      const [statsRes, invoicesRes, companyRes] = await Promise.allSettled([
        fetch('http://localhost:8000/api/dashboard/stats', { headers }),
        fetch('http://localhost:8000/api/invoices', { headers }),
        fetch('http://localhost:8000/api/company/me', { headers })
      ]);

      // Process stats
      if (statsRes.status === 'fulfilled' && statsRes.value.ok) {
        const statsData = await statsRes.value.json();
        setStats(statsData);
      } else {
        setStats({
          pendingApprovals: 0,
          invoicesProcessed: 0,
          riskAlerts: 0,
          aiTasksRunning: 0
        });
      }

      // Process invoices
      if (invoicesRes.status === 'fulfilled' && invoicesRes.value.ok) {
        const invoicesData = await invoicesRes.value.json();
        setInvoices(Array.isArray(invoicesData) ? invoicesData : []);
      }

      // Process company details
      if (companyRes.status === 'fulfilled' && companyRes.value.ok) {
        const compData = await companyRes.value.json();
        setCompanyInfo(compData);
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError('Could not connect to backend telemetry services.');
      setStats({
        pendingApprovals: 0,
        invoicesProcessed: 0,
        riskAlerts: 0,
        aiTasksRunning: 0
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const pendingCount = stats ? stats.pendingApprovals : 0;
  const processedCount = stats ? stats.invoicesProcessed : 0;
  const riskCount = stats ? stats.riskAlerts : 0;
  const aiCount = stats ? stats.aiTasksRunning : 0;

  // Recent invoices for preview
  const recentInvoices = invoices.slice(0, 5);

  return (
    <div className="company-dashboard-page">
      {/* ── Top Header & Telemetry Bar ── */}
      <header className="dashboard-header-container">
        <div className="header-text-group">
          <div className="status-pill-pulse">
            <span className="pulse-indicator"></span>
            <span className="status-text">Autonomous AI Engine Active • All Systems Operational</span>
          </div>
          <h1 className="dashboard-main-title">Company Dashboard</h1>
          <p className="dashboard-main-subtitle">
            Welcome back{companyInfo?.name ? `, ${companyInfo.name}` : ''}! Real-time financial telemetry, autonomous auditing, and invoice workflows.
          </p>
        </div>

        <div className="header-actions-group">
          <button 
            type="button" 
            className="action-btn-refresh" 
            onClick={() => fetchDashboardData(true)} 
            disabled={isRefreshing}
            title="Refresh dashboard metrics"
          >
            <RefreshCw size={16} className={isRefreshing ? 'spin-anim' : ''} />
            <span>Refresh</span>
          </button>
          <Button variant="secondary" onClick={() => navigate('/expenses')}>
            <Plus size={16} style={{ marginRight: '6px' }} />
            New Expense
          </Button>
          <Button variant="primary" onClick={() => navigate('/invoices')}>
            <UploadCloud size={16} style={{ marginRight: '6px' }} />
            Upload Invoice
          </Button>
        </div>
      </header>

      {error && (
        <div className="dashboard-error-banner">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* ── 4 Aligned KPI Cards ── */}
      <section className="dashboard-kpi-grid">
        {/* Card 1: Pending Approvals */}
        <div 
          className="kpi-card kpi-card-amber" 
          onClick={() => navigate('/approvals')}
          role="button"
          tabIndex={0}
        >
          <div className="kpi-card-header">
            <span className="kpi-card-label">Pending Approvals</span>
            <div className="kpi-icon-wrapper amber">
              <Clock size={20} />
            </div>
          </div>
          <div className="kpi-card-body">
            <span className="kpi-card-value">
              {isLoading ? '...' : pendingCount}
            </span>
          </div>
          <div className="kpi-card-footer">
            <div className={`kpi-status-badge ${pendingCount > 0 ? 'badge-amber' : 'badge-emerald'}`}>
              <span className="kpi-dot"></span>
              {pendingCount > 0 ? `${pendingCount} require manager sign-off` : 'All approvals cleared'}
            </div>
          </div>
        </div>

        {/* Card 2: Invoices Processed */}
        <div 
          className="kpi-card kpi-card-emerald" 
          onClick={() => navigate('/invoices')}
          role="button"
          tabIndex={0}
        >
          <div className="kpi-card-header">
            <span className="kpi-card-label">Invoices Processed</span>
            <div className="kpi-icon-wrapper emerald">
              <FileText size={20} />
            </div>
          </div>
          <div className="kpi-card-body">
            <span className="kpi-card-value">
              {isLoading ? '...' : processedCount}
            </span>
          </div>
          <div className="kpi-card-footer">
            <div className="kpi-status-badge badge-emerald">
              <span className="kpi-dot"></span>
              OCR Extracted & 3-Way Matched
            </div>
          </div>
        </div>

        {/* Card 3: Risk Alerts */}
        <div 
          className="kpi-card kpi-card-rose" 
          onClick={() => navigate('/fraud-risk')}
          role="button"
          tabIndex={0}
        >
          <div className="kpi-card-header">
            <span className="kpi-card-label">Risk & Fraud Alerts</span>
            <div className="kpi-icon-wrapper rose">
              <ShieldAlert size={20} />
            </div>
          </div>
          <div className="kpi-card-body">
            <span className="kpi-card-value">
              {isLoading ? '...' : riskCount}
            </span>
          </div>
          <div className="kpi-card-footer">
            <div className={`kpi-status-badge ${riskCount > 0 ? 'badge-rose' : 'badge-emerald'}`}>
              <span className="kpi-dot"></span>
              {riskCount > 0 ? `${riskCount} high-priority anomalies` : 'Zero risk flags detected'}
            </div>
          </div>
        </div>

        {/* Card 4: AI Agents Fleet */}
        <div 
          className="kpi-card kpi-card-violet" 
          onClick={() => navigate('/documents')}
          role="button"
          tabIndex={0}
        >
          <div className="kpi-card-header">
            <span className="kpi-card-label">AI Tasks & Fleet</span>
            <div className="kpi-icon-wrapper violet">
              <Activity size={20} />
            </div>
          </div>
          <div className="kpi-card-body">
            <span className="kpi-card-value">
              {isLoading ? '...' : aiCount > 0 ? `${aiCount} Active` : '4 Online'}
            </span>
          </div>
          <div className="kpi-card-footer">
            <div className="kpi-status-badge badge-violet">
              <span className="kpi-dot"></span>
              Autonomous pipeline healthy
            </div>
          </div>
        </div>
      </section>

      {/* ── Main Dashboard Balanced 2-Column Grid ── */}
      <div className="dashboard-content-layout">
        {/* Left Column: Primary Attention Center & Live Stream */}
        <div className="dashboard-primary-col">
          {/* Attention Required Card */}
          <section className="dashboard-panel attention-panel">
            <div className="panel-header-row">
              <div className="panel-title-group">
                <AlertTriangle size={20} className="panel-icon-accent" />
                <h2 className="panel-title">Attention Required</h2>
                {pendingCount > 0 && (
                  <span className="panel-count-pill">{pendingCount}</span>
                )}
              </div>
              {pendingCount > 0 && (
                <Button variant="ghost" onClick={() => navigate('/approvals')}>
                  Go to Approvals <ArrowRight size={14} style={{ marginLeft: '4px' }} />
                </Button>
              )}
            </div>

            {pendingCount > 0 ? (
              <div className="attention-items-list">
                {invoices.filter(i => i.status === 'Pending Approval' || i.status === 'needs_review').slice(0, 3).map((item, idx) => (
                  <div key={item.id || idx} className="attention-item-card">
                    <div className="attention-item-left">
                      <div className="attention-icon-box">
                        <Clock size={18} color="#d97706" />
                      </div>
                      <div className="attention-info">
                        <h4 className="attention-name">{item.supplier || 'Incoming Invoice'}</h4>
                        <p className="attention-sub">
                          Uploaded on {item.date} • {item.amount}
                        </p>
                      </div>
                    </div>
                    <div className="attention-actions">
                      <Badge variant={item.risk === 'High' ? 'danger' : item.risk === 'Medium' ? 'warning' : 'success'}>
                        {item.risk} Risk
                      </Badge>
                      <Button variant="secondary" onClick={() => navigate(`/invoices`)}>
                        Review <ArrowRight size={14} style={{ marginLeft: '4px' }} />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="attention-clean-state">
                <div className="clean-shield-icon">
                  <ShieldCheck size={36} color="#10b981" />
                </div>
                <div className="clean-text-wrap">
                  <h3 className="clean-title">Zero Bottlenecks — All Systems In Harmony</h3>
                  <p className="clean-desc">
                    All incoming documents, payments, and approvals are verified. Talfyn's autonomous OCR and 3-way matching agents are monitoring incoming streams.
                  </p>
                </div>
                <div className="clean-tag">
                  <Check size={14} /> AI Sentinel Vigilant
                </div>
              </div>
            )}
          </section>

          {/* Recent Invoices & Financial Stream */}
          <section className="dashboard-panel stream-panel">
            <div className="panel-header-row">
              <div className="panel-title-group">
                <FileText size={20} className="panel-icon-accent" />
                <h2 className="panel-title">Recent Invoices & Documents</h2>
              </div>
              <Button variant="ghost" onClick={() => navigate('/invoices')}>
                View All <ArrowRight size={14} style={{ marginLeft: '4px' }} />
              </Button>
            </div>

            {recentInvoices.length > 0 ? (
              <div className="invoices-stream-table-wrap">
                <table className="invoices-stream-table">
                  <thead>
                    <tr>
                      <th>Vendor / Supplier</th>
                      <th>Date</th>
                      <th>Amount</th>
                      <th>Risk Level</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentInvoices.map((inv) => {
                      const vendorInitials = (inv.supplier || 'IN')
                        .split(' ')
                        .map(n => n[0])
                        .join('')
                        .substring(0, 2)
                        .toUpperCase();

                      return (
                        <tr key={inv.id}>
                          <td>
                            <div className="vendor-cell">
                              <span className="vendor-avatar">{vendorInitials}</span>
                              <span className="vendor-name" title={inv.supplier}>
                                {inv.supplier}
                              </span>
                            </div>
                          </td>
                          <td className="text-muted">{inv.date}</td>
                          <td className="amount-cell">{inv.amount}</td>
                          <td>
                            <Badge variant={inv.risk === 'High' ? 'danger' : inv.risk === 'Medium' ? 'warning' : 'success'}>
                              {inv.risk}
                            </Badge>
                          </td>
                          <td>
                            <Badge variant={
                              inv.status === 'approved' ? 'success' : 
                              inv.status === 'rejected' ? 'danger' : 
                              inv.status === 'Pending Approval' || inv.status === 'needs_review' ? 'warning' : 'processing'
                            }>
                              {inv.status}
                            </Badge>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button 
                              type="button" 
                              className="stream-view-btn"
                              onClick={() => navigate('/invoices')}
                              title="Inspect invoice details"
                            >
                              <span>View</span>
                              <ArrowRight size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="stream-empty-state">
                <div className="stream-empty-icon">
                  <UploadCloud size={32} color="var(--brand-primary)" />
                </div>
                <h3>No Invoices Uploaded Yet</h3>
                <p>Upload your first PDF or image invoice to experience automated OCR extraction, 3-way matching, and fraud analysis.</p>
                <Button variant="primary" onClick={() => navigate('/invoices')}>
                  <UploadCloud size={16} style={{ marginRight: '6px' }} />
                  Upload First Invoice
                </Button>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Quick Operations & AI Fleet Telemetry */}
        <div className="dashboard-secondary-col">
          {/* Quick Operations Hub */}
          <section className="dashboard-panel side-panel">
            <h3 className="side-panel-title">Quick Operations</h3>
            <p className="side-panel-subtitle">Instant shortcuts to daily financial workflows</p>
            
            <div className="quick-actions-stack">
              <div 
                className="quick-action-tile" 
                onClick={() => navigate('/invoices')}
                role="button"
                tabIndex={0}
              >
                <div className="quick-icon-box q-blue">
                  <UploadCloud size={18} />
                </div>
                <div className="quick-tile-body">
                  <div className="quick-tile-title">Upload Invoices</div>
                  <div className="quick-tile-desc">Extract line items & tax details</div>
                </div>
                <ArrowUpRight size={16} className="quick-arrow" />
              </div>

              <div 
                className="quick-action-tile" 
                onClick={() => navigate('/expenses')}
                role="button"
                tabIndex={0}
              >
                <div className="quick-icon-box q-teal">
                  <CreditCard size={18} />
                </div>
                <div className="quick-tile-body">
                  <div className="quick-tile-title">Submit Expense</div>
                  <div className="quick-tile-desc">Receipt verification & ledger sync</div>
                </div>
                <ArrowUpRight size={16} className="quick-arrow" />
              </div>

              <div 
                className="quick-action-tile" 
                onClick={() => navigate('/bank-reconciliation')}
                role="button"
                tabIndex={0}
              >
                <div className="quick-icon-box q-indigo">
                  <Landmark size={18} />
                </div>
                <div className="quick-tile-body">
                  <div className="quick-tile-title">Bank Reconciliation</div>
                  <div className="quick-tile-desc">Match statements with journal entries</div>
                </div>
                <ArrowUpRight size={16} className="quick-arrow" />
              </div>

              <div 
                className="quick-action-tile" 
                onClick={() => navigate('/fraud-risk')}
                role="button"
                tabIndex={0}
              >
                <div className="quick-icon-box q-rose">
                  <ShieldAlert size={18} />
                </div>
                <div className="quick-tile-body">
                  <div className="quick-tile-title">Fraud Sentinel</div>
                  <div className="quick-tile-desc">Anomaly & duplicate payment checks</div>
                </div>
                <ArrowUpRight size={16} className="quick-arrow" />
              </div>
            </div>
          </section>

          {/* AI Autonomous Fleet Telemetry */}
          <section className="dashboard-panel side-panel">
            <div className="fleet-header-row">
              <div>
                <h3 className="side-panel-title">Autonomous Agent Fleet</h3>
                <p className="side-panel-subtitle">Dedicated tenant AI workers</p>
              </div>
              <span className="fleet-active-badge">4 Online</span>
            </div>

            <div className="agent-fleet-stack">
              <div className="agent-fleet-row">
                <div className="agent-avatar-box">
                  <Bot size={16} color="var(--brand-primary)" />
                </div>
                <div className="agent-info-wrap">
                  <div className="agent-name">Invoice Extraction Agent</div>
                  <div className="agent-role">OCR & GL Coding</div>
                </div>
                <span className="agent-pulse-pill online">
                  <span className="agent-dot"></span> Active
                </span>
              </div>

              <div className="agent-fleet-row">
                <div className="agent-avatar-box">
                  <ShieldCheck size={16} color="#059669" />
                </div>
                <div className="agent-info-wrap">
                  <div className="agent-name">Fraud Sentinel</div>
                  <div className="agent-role">Risk & Pattern Scanner</div>
                </div>
                <span className="agent-pulse-pill online">
                  <span className="agent-dot"></span> Active
                </span>
              </div>

              <div className="agent-fleet-row">
                <div className="agent-avatar-box">
                  <Layers size={16} color="#6366f1" />
                </div>
                <div className="agent-info-wrap">
                  <div className="agent-name">Reconciliation Bot</div>
                  <div className="agent-role">3-Way Match & Sync</div>
                </div>
                <span className="agent-pulse-pill online">
                  <span className="agent-dot"></span> Active
                </span>
              </div>

              <div className="agent-fleet-row">
                <div className="agent-avatar-box">
                  <Sparkles size={16} color="#d97706" />
                </div>
                <div className="agent-info-wrap">
                  <div className="agent-name">Approval Router</div>
                  <div className="agent-role">Multi-level Policy Guard</div>
                </div>
                <span className="agent-pulse-pill online">
                  <span className="agent-dot"></span> Active
                </span>
              </div>
            </div>
          </section>

          {/* Efficiency & Audit Score Card */}
          <section className="dashboard-panel side-panel metrics-highlight-panel">
            <div className="metrics-highlight-top">
              <span className="highlight-tag">Autonomous Reliability</span>
              <div className="highlight-score-wrap">
                <span className="highlight-big-number">99.4%</span>
                <span className="highlight-sub">Accuracy Rate</span>
              </div>
            </div>
            <div className="highlight-progress-bar-wrap">
              <div className="highlight-progress-bar" style={{ width: '99.4%' }}></div>
            </div>
            <div className="highlight-footer-metrics">
              <div className="highlight-sub-metric">
                <span className="m-val">&lt; 3.2s</span>
                <span className="m-lbl">Avg. Extraction</span>
              </div>
              <div className="highlight-sub-metric">
                <span className="m-val">100%</span>
                <span className="m-lbl">Audit Coverage</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
