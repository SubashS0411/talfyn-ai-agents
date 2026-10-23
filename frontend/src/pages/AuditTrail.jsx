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
  Tag
} from 'lucide-react';
import { Badge } from '../components/Badge/Badge';
import { Button } from '../components/Button/Button';
import { EmptyState } from '../components/EmptyState/EmptyState';

const ACTION_MAP = {
  // Agent pipeline actions
  LOAD: { label: 'Document Loaded', icon: Database, color: '#6366f1' },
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

  const filteredData = data.filter(entry => {
    if (selectedAgent !== 'ALL') {
      const entryAgent = entry.agent || entry.user || '';
      if (!entryAgent.toLowerCase().includes(selectedAgent.toLowerCase())) {
        return false;
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchAction = entry.action && entry.action.toLowerCase().includes(q);
      const matchUser = entry.user && entry.user.toLowerCase().includes(q);
      const matchDetails = entry.details && entry.details.toLowerCase().includes(q);
      const matchEntity = entry.entityId && entry.entityId.toLowerCase().includes(q);
      const matchType = entry.entityType && entry.entityType.toLowerCase().includes(q);
      return matchAction || matchUser || matchDetails || matchEntity || matchType;
    }
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Company Audit Trail</h1>
            <p style={{ color: 'var(--text-secondary)' }}>
              Real-time immutable ledger of all actions taken by autonomous AI agents, orchestrators, and enterprise users.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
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
              Live Audit Stream (MongoDB Ledger)
            </span>
            <Button variant="secondary" onClick={fetchData} title="Refresh real-time audit stream">
              <RefreshCw size={14} />
            </Button>
          </div>
        </div>
      </header>

      {/* Filter and Search Bar */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '0.75rem',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'var(--bg-surface)',
        padding: '0.875rem 1rem',
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-sm)'
      }}>
        {/* Search */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: '1 1 240px', position: 'relative' }}>
          <Search size={16} color="var(--text-tertiary)" style={{ position: 'absolute', left: '0.75rem' }} />
          <input
            type="text"
            placeholder="Search actions, agents, entity IDs, or reasoning..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '0.5rem 0.75rem 0.5rem 2.25rem',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-color)',
              backgroundColor: 'var(--bg-subtle)',
              fontSize: '0.875rem',
              color: 'var(--text-primary)',
              outline: 'none'
            }}
          />
        </div>

        {/* Agent filter tabs */}
        <div style={{ display: 'flex', gap: '0.35rem', overflowX: 'auto', paddingBottom: '2px' }}>
          {[
            { id: 'ALL', label: 'All Records' },
            { id: 'invoice', label: 'Invoice Agent' },
            { id: 'expense', label: 'Expense Agent' },
            { id: 'fraud', label: 'Fraud Detection' },
            { id: 'bank', label: 'Bank Recon' },
            { id: 'payment', label: 'Payment Agent' },
            { id: 'orchestrator', label: 'Orchestrator' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setSelectedAgent(tab.id)}
              style={{
                padding: '0.35rem 0.75rem',
                borderRadius: 'var(--radius-sm)',
                fontSize: '0.8rem',
                fontWeight: selectedAgent === tab.id ? 600 : 500,
                border: '1px solid',
                borderColor: selectedAgent === tab.id ? 'var(--primary)' : 'var(--border-color)',
                backgroundColor: selectedAgent === tab.id ? 'var(--primary)' : 'transparent',
                color: selectedAgent === tab.id ? '#ffffff' : 'var(--text-secondary)',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                whiteSpace: 'nowrap'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      
      {isLoading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} style={{ animation: 'spin 1s linear infinite', marginBottom: '0.5rem' }} />
          <div>Retrieving real-time ledger entries from MongoDB...</div>
        </div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : filteredData.length === 0 ? (
        <EmptyState 
          icon={ListOrdered}
          title={searchQuery || selectedAgent !== 'ALL' ? "No Matching Records" : "No Audit Records Yet"}
          description={
            searchQuery || selectedAgent !== 'ALL'
              ? "No entries match your current search criteria. Clear filters to view all entries."
              : "Audit entries are continuously recorded as real invoices are processed, AI agents execute decisions, and payments are reconciled."
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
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
                style={{ 
                  display: 'flex', 
                  gap: '1rem', 
                  position: 'relative',
                  cursor: 'pointer',
                }}
                onClick={() => setExpandedId(isExpanded ? null : entry.id)}
              >
                {/* Timeline connector */}
                <div style={{ 
                  display: 'flex', 
                  flexDirection: 'column', 
                  alignItems: 'center', 
                  width: '40px', 
                  flexShrink: 0 
                }}>
                  <div style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    backgroundColor: `${actionCfg.color}15`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    border: `2px solid ${actionCfg.color}35`,
                  }}>
                    <Icon size={16} color={actionCfg.color} />
                  </div>
                  {!isLast && (
                    <div style={{
                      width: '2px',
                      flex: 1,
                      backgroundColor: 'var(--border-color)',
                      minHeight: '20px',
                    }} />
                  )}
                </div>

                {/* Content Card */}
                <div style={{ 
                  flex: 1, 
                  backgroundColor: 'var(--bg-surface)', 
                  border: '1px solid var(--border-color)', 
                  borderRadius: 'var(--radius-md)',
                  padding: '1rem 1.25rem',
                  marginBottom: '0.75rem',
                  transition: 'all 0.15s ease',
                  boxShadow: isExpanded ? 'var(--shadow-md)' : 'var(--shadow-sm)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                        <span style={{ fontWeight: 600, fontSize: '0.975rem', color: 'var(--text-primary)' }}>
                          {actionCfg.label}
                        </span>
                        {entry.rawAction && (
                          <span style={{
                            padding: '0.15rem 0.45rem',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            borderRadius: '4px',
                            backgroundColor: 'var(--bg-subtle)',
                            color: 'var(--text-tertiary)',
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
                      
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', color: 'var(--text-secondary)', fontSize: '0.8rem', flexWrap: 'wrap' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontWeight: 500 }}>
                          <Bot size={13} color="#6366f1" /> {entry.user}
                        </span>
                        {entry.entityType && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <Tag size={12} /> {entry.entityType}
                            {entry.entityId && (
                              <span style={{ fontFamily: 'monospace', color: 'var(--text-tertiary)' }}>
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
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--text-tertiary)' }}>
                          <Clock size={12} /> {getTimeDiff(entry.date)}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.775rem', color: 'var(--text-tertiary)' }}>
                        {new Date(entry.date).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {isExpanded ? <ChevronUp size={16} color="var(--text-tertiary)" /> : <ChevronDown size={16} color="var(--text-tertiary)" />}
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
                        <div style={{
                          padding: '0.875rem',
                          backgroundColor: 'var(--bg-subtle)',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '0.85rem',
                          color: 'var(--text-secondary)',
                          lineHeight: 1.6,
                          borderLeft: `3px solid ${actionCfg.color}`
                        }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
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
                          backgroundColor: 'var(--bg-subtle)',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '0.8rem',
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '0.5rem',
                          alignItems: 'center'
                        }}>
                          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Metadata:</span>
                          {Object.entries(entry.metadata).map(([k, v]) => (
                            <span 
                              key={k} 
                              style={{ 
                                padding: '0.2rem 0.5rem', 
                                backgroundColor: 'var(--bg-surface)', 
                                border: '1px solid var(--border-color)', 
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
                          backgroundColor: 'var(--bg-subtle)',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '0.85rem',
                          color: 'var(--text-secondary)'
                        }}>
                          <strong style={{ color: 'var(--text-primary)' }}>Details:</strong> {entry.details}
                        </div>
                      )}

                      {/* Ledger footprint */}
                      <div style={{ 
                        fontSize: '0.725rem', 
                        color: 'var(--text-tertiary)', 
                        display: 'flex', 
                        justifyContent: 'space-between',
                        paddingTop: '0.25rem',
                        borderTop: '1px dashed var(--border-color)'
                      }}>
                        <span>Record Hash ID: <code style={{ color: 'var(--text-secondary)' }}>{entry.id}</code></span>
                        <span>Audited Entity: <strong>{entry.entityType || 'Platform'}</strong> {entry.entityId ? `(${entry.entityId})` : ''}</span>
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

