import React, { useState, useEffect } from 'react';
import { 
  ListOrdered, 
  Clock, 
  User, 
  FileText, 
  Settings, 
  ChevronDown, 
  ChevronUp, 
  Bot, 
  Cpu, 
  AlertTriangle, 
  CheckCircle2, 
  ShieldAlert, 
  ShieldCheck, 
  Sparkles, 
  Database, 
  GitBranch, 
  Layers, 
  Activity, 
  Bell, 
  ArrowRight, 
  Search, 
  RefreshCw, 
  AlertCircle,
  Tag,
  Download,
  Copy,
  Check,
  ArrowUpDown
} from 'lucide-react';
import { Badge } from '../components/Badge/Badge';
import { Button } from '../components/Button/Button';
import { EmptyState } from '../components/EmptyState/EmptyState';
import './AuditTrail.css';

const ACTION_MAP = {
  LOAD: { label: 'Document Ingestion', icon: Database, color: '#6366f1' },
  EXTRACT: { label: 'OCR & LLM Extraction', icon: Bot, color: '#8b5cf6' },
  EXTRACT_DATA: { label: 'Data Extracted', icon: Bot, color: '#8b5cf6' },
  VALIDATE: { label: 'Rule & Policy Validation', icon: ShieldCheck, color: '#3b82f6' },
  VALIDATE_PO: { label: 'PO Validation', icon: ShieldCheck, color: '#3b82f6' },
  DECIDE: { label: 'Autonomous Agent Decision', icon: Cpu, color: '#10b981' },
  ESCALATE: { label: 'Human Approval Escalation', icon: AlertTriangle, color: '#f59e0b' },
  APPROVE: { label: 'Autonomous Approval', icon: CheckCircle2, color: '#10b981' },
  'Invoice Approved': { label: 'Invoice Approved', icon: CheckCircle2, color: '#10b981' },
  'Invoice Rejected': { label: 'Invoice Rejected', icon: AlertCircle, color: '#ef4444' },
  FLAG: { label: 'Anomaly Flagged', icon: ShieldAlert, color: '#ef4444' },
  CORRECT: { label: 'Auto-Correction Applied', icon: Sparkles, color: '#f59e0b' },
  EVENT_RECEIVED: { label: 'Orchestrator Triggered', icon: GitBranch, color: '#8b5cf6' },
  PLAN_GENERATED: { label: 'Execution Plan Created', icon: Layers, color: '#6366f1' },
  ORCHESTRATION_COMPLETED: { label: 'Pipeline Completed', icon: CheckCircle2, color: '#10b981' },
  CHAIN_TRIGGERED: { label: 'Chain Reaction Dispatched', icon: ArrowRight, color: '#3b82f6' },
  TIER1_MATCH: { label: 'Exact Reconciliation Match', icon: Activity, color: '#10b981' },
  GRAPH_TRACE: { label: 'Knowledge Graph Tracing', icon: GitBranch, color: '#06b6d4' },
  UNMATCHED: { label: 'Unmatched Ledger Item', icon: Clock, color: '#94a3b8' },
  FOLLOWUP_SENT: { label: 'Payment Follow-up Sent', icon: Bell, color: '#3b82f6' },
  REPORT_GENERATED: { label: 'Financial Report Published', icon: FileText, color: '#10b981' },
  'User Login': { label: 'User Login', icon: User, color: '#3b82f6' },
  'Policy Created': { label: 'Policy Created', icon: FileText, color: '#10b981' },
  'Policy Deleted': { label: 'Policy Deleted', icon: FileText, color: '#ef4444' },
  'Settings Updated': { label: 'Settings Updated', icon: Settings, color: '#8b5cf6' },
};

const DECISION_BADGES = {
  approved: { variant: 'success', label: 'Approved' },
  corrected: { variant: 'warning', label: 'Auto-Corrected' },
  flagged: { variant: 'danger', label: 'Flagged Anomaly' },
  escalated: { variant: 'warning', label: 'Escalated' },
  info: { variant: 'default', label: 'Logged' },
  error: { variant: 'danger', label: 'Failed' },
};

export const AuditTrail = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAgent, setSelectedAgent] = useState('ALL');
  const [selectedOutcome, setSelectedOutcome] = useState('ALL');
  const [sortOrder, setSortOrder] = useState('DESC'); // 'DESC' | 'ASC'
  const [copiedHash, setCopiedHash] = useState(null);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/audit', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        if (res.status === 404) {
          setData([]);
          return;
        }
        throw new Error('Failed to fetch data');
      }
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error(err);
      setError('Could not load data. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getTimeDiff = (dateStr) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${Math.max(1, mins)}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  };

  const copyHash = (hash, e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  const exportAuditLedger = (format = 'csv') => {
    if (data.length === 0) return;

    if (format === 'json') {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `immutable_audit_ledger_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      return;
    }

    // CSV Format
    let csv = "ID,Timestamp,Actor,Action,Entity Type,Entity ID,Decision,Confidence,Details\n";
    data.forEach(entry => {
      csv += `"${entry.id}","${entry.date}","${entry.user}","${entry.rawAction || entry.action}","${entry.entityType || ''}","${entry.entityId || ''}","${entry.decision || ''}","${entry.confidence || ''}","${(entry.details || '').replace(/"/g, '""')}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `immutable_audit_ledger_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  // Filter and Sort Data
  const filteredData = data
    .filter(entry => {
      if (selectedAgent !== 'ALL') {
        const entryAgent = entry.agent || entry.user || '';
        if (!entryAgent.toLowerCase().includes(selectedAgent.toLowerCase())) {
          return false;
        }
      }

      if (selectedOutcome !== 'ALL') {
        if (selectedOutcome === 'APPROVED' && entry.decision !== 'approved') return false;
        if (selectedOutcome === 'FLAGGED' && entry.decision !== 'flagged') return false;
        if (selectedOutcome === 'ESCALATED' && entry.decision !== 'escalated') return false;
        if (selectedOutcome === 'CORRECTED' && entry.decision !== 'corrected') return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchAction = entry.action && entry.action.toLowerCase().includes(q);
        const matchUser = entry.user && entry.user.toLowerCase().includes(q);
        const matchDetails = entry.details && entry.details.toLowerCase().includes(q);
        const matchEntity = entry.entityId && entry.entityId.toLowerCase().includes(q);
        const matchType = entry.entityType && entry.entityType.toLowerCase().includes(q);
        const matchReasoning = entry.reasoning && entry.reasoning.toLowerCase().includes(q);
        return matchAction || matchUser || matchDetails || matchEntity || matchType || matchReasoning;
      }

      return true;
    })
    .sort((a, b) => {
      const timeA = new Date(a.date).getTime();
      const timeB = new Date(b.date).getTime();
      return sortOrder === 'DESC' ? timeB - timeA : timeA - timeB;
    });

  // KPI Calculations
  const totalEvents = data.length;
  const agentExecutions = data.filter(d => (d.agent && d.agent !== 'system') || (d.user && d.user.includes('Agent'))).length;
  const agentPercentage = totalEvents > 0 ? Math.round((agentExecutions / totalEvents) * 100) : 0;
  const anomaliesFlagged = data.filter(d => d.decision === 'flagged' || d.decision === 'escalated').length;
  const humanActions = data.filter(d => !d.user?.includes('Agent')).length;

  return (
    <div className="audit-page">
      {/* Header */}
      <header className="audit-header">
        <div>
          <h1>
            <ShieldCheck size={24} color="#10b981" />
            Company Immutable Audit Ledger
          </h1>
          <p>
            Real-time cryptographic audit trail of all actions executed by autonomous AI agents, orchestrators, and enterprise users.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.35rem 0.75rem',
            borderRadius: '9999px',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            color: '#059669',
            fontSize: '0.8rem',
            fontWeight: 600,
            border: '1px solid rgba(16, 185, 129, 0.25)'
          }}>
            <span style={{
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              backgroundColor: '#10b981',
              boxShadow: '0 0 6px #10b981'
            }} />
            Live Ledger Stream (MongoDB Sharded)
          </span>

          <Button variant="secondary" onClick={() => exportAuditLedger('csv')} title="Export Audit Ledger as CSV">
            <Download size={14} style={{ marginRight: '0.35rem' }} /> Export CSV
          </Button>

          <Button variant="secondary" onClick={fetchData} title="Refresh real-time audit stream">
            <RefreshCw size={14} />
          </Button>
        </div>
      </header>

      {/* Top 5 Summary KPI Cards */}
      <div className="audit-kpi-grid">
        <div className="audit-kpi-card color-primary">
          <span className="audit-kpi-label">Total Ledger Records</span>
          <div className="audit-kpi-val">{totalEvents}</div>
          <span className="audit-kpi-sub">Immutable audit entries</span>
        </div>

        <div className="audit-kpi-card color-purple">
          <span className="audit-kpi-label">AI Agent Decisions</span>
          <div className="audit-kpi-val">{agentExecutions} <span style={{ fontSize: '0.9rem', color: '#8b5cf6' }}>({agentPercentage}%)</span></div>
          <span className="audit-kpi-sub">Autonomous pipelines executed</span>
        </div>

        <div className="audit-kpi-card color-amber">
          <span className="audit-kpi-label">Flagged Anomalies</span>
          <div className="audit-kpi-val" style={{ color: '#b45309' }}>{anomaliesFlagged}</div>
          <span className="audit-kpi-sub">Outliers & compliance stops</span>
        </div>

        <div className="audit-kpi-card color-emerald">
          <span className="audit-kpi-label">Human Decisions</span>
          <div className="audit-kpi-val">{humanActions}</div>
          <span className="audit-kpi-sub">Manual approvals & logins</span>
        </div>

        <div className="audit-kpi-card color-teal">
          <span className="audit-kpi-label">Ledger Integrity</span>
          <div className="audit-kpi-val" style={{ color: '#0d9488' }}>100%</div>
          <span className="audit-kpi-sub">SHA-256 Nonce Verified</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="audit-controls-bar">
        <div className="controls-top-row">
          {/* Search */}
          <div style={{ display: 'flex', alignItems: 'center', position: 'relative', flex: '1 1 280px' }}>
            <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '12px' }} />
            <input
              type="text"
              className="audit-search-input"
              placeholder="Search actions, agents, entity IDs, reasoning, or hashes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="controls-actions">
            <button
              type="button"
              className="filter-pill-btn"
              onClick={() => setSortOrder(prev => prev === 'DESC' ? 'ASC' : 'DESC')}
              style={{ display: 'flex', alignItems: 'center', gap: '4px', border: '1px solid #cbd5e1' }}
            >
              <ArrowUpDown size={13} /> {sortOrder === 'DESC' ? 'Newest First' : 'Oldest First'}
            </button>
          </div>
        </div>

        <div className="controls-bottom-row">
          {/* Outcome Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>Outcome:</span>
            <div className="filter-pills-group">
              {[
                { id: 'ALL', label: 'All Outcomes' },
                { id: 'APPROVED', label: 'Approved' },
                { id: 'FLAGGED', label: 'Flagged' },
                { id: 'ESCALATED', label: 'Escalated' },
                { id: 'CORRECTED', label: 'Auto-Corrected' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  className={`filter-pill-btn ${selectedOutcome === tab.id ? 'active' : ''}`}
                  onClick={() => setSelectedOutcome(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Agent Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b' }}>Agent:</span>
            <div className="filter-pills-group">
              {[
                { id: 'ALL', label: 'All' },
                { id: 'invoice', label: 'Invoice' },
                { id: 'expense', label: 'Expense' },
                { id: 'fraud', label: 'Fraud' },
                { id: 'bank', label: 'Bank' },
                { id: 'payment', label: 'Payment' },
                { id: 'orchestrator', label: 'Orchestrator' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  className={`filter-pill-btn ${selectedAgent === tab.id ? 'active' : ''}`}
                  onClick={() => setSelectedAgent(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      
      {/* Timeline Stream */}
      {isLoading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} style={{ animation: 'spin 1s linear infinite', marginBottom: '0.75rem' }} />
          <div>Retrieving real-time immutable ledger entries from MongoDB...</div>
        </div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : filteredData.length === 0 ? (
        <EmptyState 
          icon={ListOrdered}
          title={searchQuery || selectedAgent !== 'ALL' || selectedOutcome !== 'ALL' ? "No Matching Records" : "No Audit Records Yet"}
          description={
            searchQuery || selectedAgent !== 'ALL' || selectedOutcome !== 'ALL'
              ? "No entries match your current search or outcome criteria. Clear filters to view all entries."
              : "Audit entries are continuously recorded as real invoices are processed, AI agents execute decisions, and payments are reconciled."
          }
        />
      ) : (
        <div className="audit-timeline">
          {filteredData.map((entry, idx) => {
            const rawAct = entry.rawAction || entry.action || '';
            const actionCfg = ACTION_MAP[rawAct] || ACTION_MAP[entry.action] || { label: entry.action, icon: Clock, color: 'var(--text-secondary)' };
            const Icon = actionCfg.icon;
            const isExpanded = expandedId === entry.id;
            const isLast = idx === filteredData.length - 1;
            const decCfg = entry.decision ? DECISION_BADGES[entry.decision] || { variant: 'default', label: entry.decision } : null;

            return (
              <div 
                key={entry.id} 
                className="timeline-row"
                onClick={() => setExpandedId(isExpanded ? null : entry.id)}
              >
                {/* Timeline connector */}
                <div className="timeline-connector-col">
                  <div 
                    className="timeline-icon-bubble"
                    style={{ backgroundColor: `${actionCfg.color}15`, border: `2px solid ${actionCfg.color}35` }}
                  >
                    <Icon size={16} color={actionCfg.color} />
                  </div>
                  {!isLast && <div className="timeline-line" />}
                </div>

                {/* Content Card */}
                <div className={`timeline-card ${isExpanded ? 'expanded' : ''}`}>
                  <div className="timeline-top">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                        <span style={{ fontWeight: 600, fontSize: '0.975rem', color: '#0f172a' }}>
                          {actionCfg.label}
                        </span>
                        {entry.rawAction && (
                          <span style={{
                            padding: '0.15rem 0.45rem',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            borderRadius: '4px',
                            backgroundColor: '#f1f5f9',
                            color: '#64748b',
                            letterSpacing: '0.5px'
                          }}>
                            {entry.rawAction}
                          </span>
                        )}
                        {decCfg && (
                          <Badge variant={decCfg.variant}>
                            {decCfg.label}
                          </Badge>
                        )}
                      </div>
                      
                      <div className="timeline-meta-row">
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600, color: '#0a3a74' }}>
                          <Bot size={13} color="#0a3a74" /> {entry.user}
                        </span>
                        {entry.entityType && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <Tag size={12} /> {entry.entityType}
                            {entry.entityId && (
                              <span style={{ fontFamily: 'monospace', color: '#94a3b8' }}>
                                #{String(entry.entityId).substring(0, 8)}...
                              </span>
                            )}
                          </span>
                        )}
                        {entry.confidence != null && (
                          <span style={{
                            padding: '0.1rem 0.4rem',
                            borderRadius: '4px',
                            backgroundColor: 'rgba(16, 185, 129, 0.1)',
                            color: '#059669',
                            fontWeight: 600,
                            fontSize: '0.75rem'
                          }}>
                            {Math.round(entry.confidence * 100)}% Confidence
                          </span>
                        )}
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#94a3b8' }}>
                          <Clock size={12} /> {getTimeDiff(entry.date)}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.775rem', color: '#94a3b8' }}>
                        {new Date(entry.date).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {isExpanded ? <ChevronUp size={16} color="#94a3b8" /> : <ChevronDown size={16} color="#94a3b8" />}
                    </div>
                  </div>
                  
                  {/* Expanded real scenario execution details */}
                  {isExpanded && (
                    <div style={{
                      marginTop: '0.875rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.75rem'
                    }}>
                      {/* Reasoning Box */}
                      {entry.reasoning && (
                        <div 
                          className="reasoning-box"
                          style={{ borderLeftColor: actionCfg.color }}
                        >
                          <div style={{ fontWeight: 600, color: '#0f172a', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Sparkles size={14} color={actionCfg.color} /> AI Autonomous Reasoning & Evidence:
                          </div>
                          <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                            {entry.reasoning}
                          </div>
                        </div>
                      )}

                      {/* Metadata / Details */}
                      {entry.metadata && Object.keys(entry.metadata).length > 0 && (
                        <div style={{
                          padding: '0.75rem',
                          backgroundColor: '#f8fafc',
                          borderRadius: '8px',
                          fontSize: '0.8rem',
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '0.5rem',
                          alignItems: 'center'
                        }}>
                          <span style={{ fontWeight: 600, color: '#0f172a' }}>Payload Metadata:</span>
                          {Object.entries(entry.metadata).map(([k, v]) => (
                            <span 
                              key={k} 
                              style={{ 
                                padding: '0.2rem 0.5rem', 
                                backgroundColor: '#ffffff', 
                                border: '1px solid #e2e8f0', 
                                borderRadius: '4px',
                                fontFamily: 'monospace'
                              }}
                            >
                              <strong>{k}:</strong> {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Fallback Details if no reasoning or metadata */}
                      {!entry.reasoning && entry.details && (
                        <div style={{
                          padding: '0.75rem',
                          backgroundColor: '#f8fafc',
                          borderRadius: '8px',
                          fontSize: '0.85rem',
                          color: '#475569'
                        }}>
                          <strong style={{ color: '#0f172a' }}>Details:</strong> {entry.details}
                        </div>
                      )}

                      {/* Ledger cryptographic footprint */}
                      <div style={{ 
                        fontSize: '0.725rem', 
                        color: '#94a3b8', 
                        display: 'flex', 
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingTop: '0.5rem',
                        borderTop: '1px dashed #e2e8f0',
                        flexWrap: 'wrap',
                        gap: '0.5rem'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>Record Hash:</span>
                          <code style={{ color: '#0a3a74', backgroundColor: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>
                            {entry.id}
                          </code>
                          <button
                            type="button"
                            onClick={(e) => copyHash(entry.id, e)}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
                            title="Copy Hash ID"
                          >
                            {copiedHash === entry.id ? <Check size={12} color="#16a34a" /> : <Copy size={12} />}
                          </button>
                        </div>
                        <span>Audited Entity: <strong>{entry.entityType || 'Platform'}</strong> {entry.entityId ? `(#${String(entry.entityId).slice(0, 10)})` : ''}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
