import React, { useState, useEffect } from 'react';
import { ListOrdered, Clock, User, FileText, Shield, Settings, ChevronDown, ChevronUp } from 'lucide-react';
import { Badge } from '../components/Badge/Badge';
import { EmptyState } from '../components/EmptyState/EmptyState';

const actionIcons = {
  'User Login': { icon: User, color: '#3b82f6' },
  'Policy Created': { icon: FileText, color: '#10b981' },
  'Policy Deleted': { icon: FileText, color: '#ef4444' },
  'Invoice Approved': { icon: Shield, color: '#22c55e' },
  'Invoice Rejected': { icon: Shield, color: '#f59e0b' },
  'Settings Updated': { icon: Settings, color: '#8b5cf6' },
};

export const AuditTrail = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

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
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Company Audit Trail</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Review all actions taken by users and AI agents across your organization.</p>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading audit trail...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : data.length === 0 ? (
        <EmptyState 
          icon={ListOrdered}
          title="No Audit Records"
          description="No actions have been recorded yet. Audit entries will appear here as users and AI agents perform operations."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
          {data.map((entry, idx) => {
            const actionCfg = actionIcons[entry.action] || { icon: Clock, color: 'var(--text-secondary)' };
            const Icon = actionCfg.icon;
            const isExpanded = expandedId === entry.id;
            const isLast = idx === data.length - 1;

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
                    border: `2px solid ${actionCfg.color}30`,
                  }}>
                    <Icon size={16} color={actionCfg.color} />
                  </div>
                  {!isLast && (
                    <div style={{
                      width: '2px',
                      flex: 1,
                      backgroundColor: 'var(--border-color)',
                      minHeight: '16px',
                    }} />
                  )}
                </div>

                {/* Content */}
                <div style={{ 
                  flex: 1, 
                  backgroundColor: 'var(--bg-surface)', 
                  border: '1px solid var(--border-color)', 
                  borderRadius: 'var(--radius-md)',
                  padding: '1rem 1.25rem',
                  marginBottom: '0.75rem',
                  transition: 'box-shadow var(--transition-fast)',
                  boxShadow: isExpanded ? 'var(--shadow-md)' : 'var(--shadow-sm)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.95rem', marginBottom: '0.25rem' }}>
                        {entry.action}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <User size={12} /> {entry.user}
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Clock size={12} /> {getTimeDiff(entry.date)}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Badge variant="default">{new Date(entry.date).toLocaleDateString()}</Badge>
                      {isExpanded ? <ChevronUp size={16} color="var(--text-tertiary)" /> : <ChevronDown size={16} color="var(--text-tertiary)" />}
                    </div>
                  </div>
                  
                  {isExpanded && entry.details && (
                    <div style={{
                      marginTop: '0.75rem',
                      padding: '0.75rem',
                      backgroundColor: 'var(--bg-subtle)',
                      borderRadius: 'var(--radius-sm)',
                      fontSize: '0.85rem',
                      color: 'var(--text-secondary)',
                      lineHeight: 1.6,
                    }}>
                      <strong style={{ color: 'var(--text-primary)' }}>Details:</strong> {entry.details}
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
