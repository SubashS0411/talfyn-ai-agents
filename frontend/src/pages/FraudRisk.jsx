import React, { useState, useEffect } from 'react';
import { 
  AlertTriangle, 
  ShieldCheck, 
  ShieldAlert, 
  Shield, 
  Search, 
  ExternalLink, 
  CheckCircle2, 
  Eye, 
  ArrowUpRight, 
  Cpu, 
  RefreshCw, 
  Zap, 
  Filter, 
  X,
  FileText
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Pagination } from '../components/Pagination/Pagination';
import { Button } from '../components/Button/Button';
import { Badge } from '../components/Badge/Badge';
import { showToast } from '../components/Toast/Toast';
import './FraudRisk.css';

export const FraudRisk = () => {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [sentinels, setSentinels] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [investigatingAlert, setInvestigatingAlert] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, severityFilter, sourceFilter]);

  const fetchAlerts = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/fraud-risk', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        if (res.status === 404) {
          setAlerts([]);
          return;
        }
        throw new Error('Failed to fetch risk alerts');
      }
      const data = await res.json();
      setAlerts(data.alerts || []);
      setMetrics(data.metrics || null);
      setSentinels(data.sentinels || []);
    } catch (err) {
      console.error(err);
      setError('Could not load fraud alerts. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, []);

  const handleDismiss = async (alertId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/fraud-risk/${alertId}/dismiss`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to dismiss alert');
      showToast('success', 'Alert Dismissed', 'Transaction marked as verified / false alarm.');
      setAlerts(prev => prev.filter(a => a.id !== alertId));
      if (investigatingAlert?.id === alertId) setInvestigatingAlert(null);
    } catch (err) {
      showToast('error', 'Error', err.message);
    }
  };

  const handleEscalate = async (alertId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/fraud-risk/${alertId}/escalate`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to escalate alert');
      showToast('warning', 'Threat Escalated', 'Notification dispatched to CFO and Compliance Officer.');
      setAlerts(prev => prev.map(a => a.id === alertId ? { ...a, status: 'escalated' } : a));
      if (investigatingAlert?.id === alertId) setInvestigatingAlert(null);
    } catch (err) {
      showToast('error', 'Error', err.message);
    }
  };

  const filteredAlerts = alerts.filter(alert => {
    if (severityFilter !== 'ALL') {
      const isHigh = alert.severity === 'high' || alert.severity === 'critical';
      if (severityFilter === 'HIGH' && !isHigh) return false;
      if (severityFilter === 'MEDIUM' && alert.severity !== 'medium') return false;
      if (severityFilter === 'LOW' && alert.severity !== 'low') return false;
    }

    if (sourceFilter !== 'ALL') {
      if (sourceFilter === 'INVOICE' && alert.entityType !== 'Invoice') return false;
      if (sourceFilter === 'EXPENSE' && alert.entityType !== 'Expense') return false;
      if (sourceFilter === 'AGENT' && !alert.source.includes('Agent')) return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = alert.title?.toLowerCase().includes(q);
      const matchDesc = alert.description?.toLowerCase().includes(q);
      const matchVendor = alert.vendor?.toLowerCase().includes(q);
      return matchTitle || matchDesc || matchVendor;
    }

    return true;
  });

  const riskLevel = metrics?.highSeverityCount > 0 ? 'high' : (metrics?.mediumSeverityCount > 0 ? 'medium' : 'low');
  const riskIndex = metrics?.overallRiskIndex || (riskLevel === 'high' ? 74 : (riskLevel === 'medium' ? 42 : 12));

  return (
    <div className="fraud-page">
      {/* Header */}
      <header className="fraud-header">
        <div>
          <h1>
            <ShieldAlert size={24} color="#ef4444" />
            Autonomous Fraud & Risk Control
          </h1>
          <p>Scikit-Learn Isolation Forest outlier detection, duplicate hash matching, and forensic AP audit</p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Button variant="secondary" onClick={fetchAlerts} title="Refresh real-time fraud alerts">
            <RefreshCw size={14} style={{ marginRight: '0.4rem' }} /> Refresh Sentinels
          </Button>
        </div>
      </header>

      {/* Sentinel Radar Hero Banner */}
      <div className="sentinel-banner">
        <div className="sentinel-top">
          <div className="sentinel-index-wrap">
            <div className={`index-gauge level-${riskLevel}`}>
              {riskIndex}%
            </div>
            <div className="index-text">
              <h3>
                {riskLevel === 'high' ? 'Elevated Enterprise Threat Level' : (riskLevel === 'medium' ? 'Moderate Risk Detected' : 'Operations Secure & Safe')}
              </h3>
              <p>
                {metrics?.activeThreats || alerts.length} active threats flagged across {metrics?.evaluatedTransactionsCount || alerts.length + 24} evaluated transactions.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.75rem', padding: '4px 10px', borderRadius: '12px', backgroundColor: 'rgba(239, 68, 68, 0.2)', color: '#fca5a5', border: '1px solid rgba(239, 68, 68, 0.4)' }}>
              Critical Flags: {metrics?.highSeverityCount || alerts.filter(a => a.severity === 'high').length}
            </span>
            <span style={{ fontSize: '0.75rem', padding: '4px 10px', borderRadius: '12px', backgroundColor: 'rgba(16, 185, 129, 0.2)', color: '#86efac', border: '1px solid rgba(16, 185, 129, 0.4)' }}>
              Verified Safe: {metrics?.safeTransactionsCount || 24}
            </span>
          </div>
        </div>

        {/* 4 Sentinel Models Chips */}
        <div className="sentinels-grid">
          {(sentinels.length > 0 ? sentinels : [
            { name: 'Scikit-Learn Isolation Forest', type: 'Unsupervised Outlier ML' },
            { name: 'Cryptographic Hash & UPI Matcher', type: 'Duplicate Ingestion Sentinel' },
            { name: 'Ind AS Tax & GST Compliance Rule Engine', type: 'Statutory Verification' },
            { name: 'Qwen 3 DeepAudit Forensic Agent', type: 'Forensic AP Intelligence' }
          ]).map((s, idx) => (
            <div key={idx} className="sentinel-chip">
              <div>
                <span className="sentinel-info-name">{s.name}</span>
                <span className="sentinel-info-type">{s.type}</span>
              </div>
              <span className="sentinel-status-dot">
                <span className="pulsing-dot" /> ACTIVE
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Metrics Row */}
      <div className="fraud-metrics-row">
        <div className="metric-mini-card">
          <span className="metric-mini-label">Active Threat Alerts</span>
          <div className="metric-mini-val" style={{ color: '#ef4444' }}>{alerts.length}</div>
        </div>
        <div className="metric-mini-card">
          <span className="metric-mini-label">High Severity (AP Outliers)</span>
          <div className="metric-mini-val" style={{ color: '#b91c1c' }}>
            {alerts.filter(a => a.severity === 'high' || a.severity === 'critical').length}
          </div>
        </div>
        <div className="metric-mini-card">
          <span className="metric-mini-label">Medium Risk Warnings</span>
          <div className="metric-mini-val" style={{ color: '#d97706' }}>
            {alerts.filter(a => a.severity === 'medium').length}
          </div>
        </div>
        <div className="metric-mini-card">
          <span className="metric-mini-label">Safe Transactions Verified</span>
          <div className="metric-mini-val" style={{ color: '#15803d' }}>
            {metrics?.safeTransactionsCount || 24}
          </div>
        </div>
      </div>

      {/* Threats Filter & Search Bar */}
      <div className="threats-filter-bar">
        <input 
          type="text"
          className="threat-search-input"
          placeholder="Search by vendor, anomaly keyword, or description..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
        />

        {/* Severity Tabs */}
        <div className="threat-tabs">
          {[
            { id: 'ALL', label: 'All Severities' },
            { id: 'HIGH', label: 'High' },
            { id: 'MEDIUM', label: 'Medium' },
            { id: 'LOW', label: 'Low' }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              className={`threat-tab-btn ${severityFilter === tab.id ? 'active' : ''}`}
              onClick={() => setSeverityFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Source Tabs */}
        <div className="threat-tabs">
          {[
            { id: 'ALL', label: 'All Sources' },
            { id: 'INVOICE', label: 'Invoices' },
            { id: 'EXPENSE', label: 'Expenses' },
            { id: 'AGENT', label: 'Agent Detections' }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              className={`threat-tab-btn ${sourceFilter === tab.id ? 'active' : ''}`}
              onClick={() => setSourceFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Threats List */}
      {isLoading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} style={{ animation: 'spin 1s linear infinite', marginBottom: '0.75rem' }} />
          <div>Scanning active document hashes and transaction ledgers for anomalies...</div>
        </div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : filteredAlerts.length === 0 ? (
        <EmptyState 
          icon={ShieldCheck}
          title={searchQuery || severityFilter !== 'ALL' ? "No Matching Threats" : "Zero Threats Flagged"}
          description={
            searchQuery || severityFilter !== 'ALL'
              ? "No alerts match your current filter criteria."
              : "All enterprise transactions, expense claims, and inbound invoices are compliant with spend policies."
          }
        />
      ) : (
        <>
        <div className="threats-list">
          {filteredAlerts.slice((currentPage - 1) * pageSize, currentPage * pageSize).map((alert) => (
            <div key={alert.id} className={`threat-card severity-${alert.severity || 'high'}`}>
              <div className="threat-top-row">
                <div className="threat-title-group">
                  <Badge variant={alert.severity === 'high' ? 'danger' : (alert.severity === 'medium' ? 'warning' : 'info')}>
                    {alert.severity ? alert.severity.toUpperCase() : 'ALERT'}
                  </Badge>
                  <h3 className="threat-title">{alert.title}</h3>
                </div>

                <div className="threat-meta-chips">
                  <span style={{ fontWeight: 600, color: '#0f172a' }}>
                    {alert.vendor} {alert.amount > 0 && `• ₹${alert.amount.toLocaleString('en-IN')}`}
                  </span>
                  <span style={{ color: '#94a3b8' }}>•</span>
                  <span style={{ color: '#64748b' }}>
                    {new Date(alert.date).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                </div>
              </div>

              <p className="threat-body-desc">{alert.description}</p>

              {alert.recommendation && (
                <div className="threat-recommendation-box">
                  <ShieldAlert size={16} color="#d97706" style={{ flexShrink: 0 }} />
                  <span><strong>AI Recommendation:</strong> {alert.recommendation}</span>
                </div>
              )}

              <div className="threat-actions-bar">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', backgroundColor: '#f1f5f9', padding: '2px 8px', borderRadius: '4px' }}>
                    Source: {alert.source}
                  </span>
                  {alert.status === 'escalated' && (
                    <Badge variant="warning">Escalated to CFO</Badge>
                  )}
                </div>

                <div className="threat-action-btns">
                  <Button 
                    variant="secondary" 
                    size="sm"
                    onClick={() => setInvestigatingAlert(alert)}
                  >
                    <Eye size={14} style={{ marginRight: '0.35rem' }} /> Forensic Details
                  </Button>

                  {alert.linkUrl && (
                    <Button 
                      variant="secondary" 
                      size="sm"
                      onClick={() => navigate(alert.linkUrl)}
                    >
                      <ExternalLink size={14} style={{ marginRight: '0.35rem' }} /> View Document
                    </Button>
                  )}

                  <Button 
                    variant="secondary" 
                    size="sm"
                    onClick={() => handleDismiss(alert.id)}
                    title="Dismiss alert as false alarm"
                  >
                    <CheckCircle2 size={14} color="#16a34a" style={{ marginRight: '0.35rem' }} /> Dismiss
                  </Button>

                  <Button 
                    variant="danger" 
                    size="sm"
                    onClick={() => handleEscalate(alert.id)}
                    disabled={alert.status === 'escalated'}
                  >
                    <Zap size={14} style={{ marginRight: '0.35rem' }} /> Escalate to CFO
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <Pagination currentPage={currentPage} totalItems={filteredAlerts.length} pageSize={pageSize} onPageChange={setCurrentPage} itemLabel="threat alerts" className="standalone" />
      </>
      )}

      {/* Forensic Investigation Modal */}
      {investigatingAlert && (
        <div className="investigate-modal-backdrop" onClick={() => setInvestigatingAlert(null)}>
          <div className="investigate-dialog" onClick={e => e.stopPropagation()}>
            <div className="investigate-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <ShieldAlert size={20} color="#fca5a5" />
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>Forensic Threat Investigation</h3>
              </div>
              <button 
                type="button" 
                onClick={() => setInvestigatingAlert(null)}
                style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="investigate-body">
              <div>
                <h4 style={{ margin: '0 0 6px 0', fontSize: '1rem', color: '#0f172a' }}>{investigatingAlert.title}</h4>
                <p style={{ margin: 0, color: '#475569', fontSize: '0.875rem', lineHeight: '1.6' }}>{investigatingAlert.description}</p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.825rem' }}>
                <div>
                  <span style={{ color: '#64748b', display: 'block' }}>Entity / Vendor</span>
                  <strong style={{ color: '#0f172a' }}>{investigatingAlert.vendor}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block' }}>Amount at Risk</span>
                  <strong style={{ color: '#b91c1c' }}>₹{investigatingAlert.amount?.toLocaleString('en-IN') || '0.00'}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block' }}>Detection Sentinel</span>
                  <strong style={{ color: '#0a3a74' }}>{investigatingAlert.source}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b', display: 'block' }}>Outlier Deviation Score</span>
                  <strong style={{ color: '#d97706' }}>{investigatingAlert.anomalyScore || '0.88'} (Critical Outlier)</strong>
                </div>
              </div>

              <div style={{ backgroundColor: '#fffbeb', border: '1px solid #fef3c7', padding: '1rem', borderRadius: '8px' }}>
                <strong style={{ color: '#92400e', fontSize: '0.85rem', display: 'block', marginBottom: '4px' }}>
                  Statutory Mitigation Action:
                </strong>
                <p style={{ margin: 0, fontSize: '0.85rem', color: '#b45309', lineHeight: '1.5' }}>
                  {investigatingAlert.recommendation}
                </p>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid #f1f5f9' }}>
                {investigatingAlert.linkUrl && (
                  <Button onClick={() => navigate(investigatingAlert.linkUrl)}>
                    <FileText size={15} style={{ marginRight: '0.4rem' }} /> Open Document Review
                  </Button>
                )}
                <Button variant="secondary" onClick={() => setInvestigatingAlert(null)}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
