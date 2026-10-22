import React, { useState, useEffect } from 'react';
import { Puzzle, CheckCircle2, XCircle, RefreshCw, Link2, Unlink, ExternalLink } from 'lucide-react';
import { Badge } from '../components/Badge/Badge';
import { Button } from '../components/Button/Button';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { showToast } from '../components/Toast/Toast';

const integrationIcons = {
  quickbooks: { gradient: 'linear-gradient(135deg, #2ca01c, #85b300)', label: 'QB' },
  xero: { gradient: 'linear-gradient(135deg, #13b5ea, #0078c1)', label: 'XE' },
  sap: { gradient: 'linear-gradient(135deg, #0078d4, #1e3a8a)', label: 'SAP' },
};

export const Integrations = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [connectingId, setConnectingId] = useState(null);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/integrations', {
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

  const handleToggleConnect = async (integration) => {
    setConnectingId(integration.id);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/integrations/${integration.id}/toggle`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to toggle integration');
      const updated = await res.json();
      setData(prev => prev.map(item =>
        item.id === updated.id ? updated : item
      ));
      const action = integration.status === 'connected' ? 'disconnected from' : 'connected to';
      showToast('success', 'Integration Updated', `Successfully ${action} ${integration.name}.`);
    } catch (err) {
      showToast('error', 'Error', err.message);
    } finally {
      setConnectingId(null);
    }
  };


  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Company Integrations</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Connect your accounting platforms, ERP systems, and bank accounts to sync data.</p>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading integrations...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : data.length === 0 ? (
        <EmptyState 
          icon={Puzzle}
          title="No Integrations Available"
          description="Integration options will appear here once configured by your platform administrator."
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem' }}>
          {data.map(integration => {
            const iconCfg = integrationIcons[integration.id] || { gradient: 'linear-gradient(135deg, #64748b, #334155)', label: integration.name?.charAt(0) || '?' };
            const isConnected = integration.status === 'connected';
            const isConnecting = connectingId === integration.id;

            return (
              <div 
                key={integration.id} 
                style={{ 
                  backgroundColor: 'var(--bg-surface)', 
                  border: `1px solid ${isConnected ? '#22c55e40' : 'var(--border-color)'}`,
                  borderRadius: 'var(--radius-lg)',
                  padding: '1.5rem',
                  transition: 'all var(--transition-fast)',
                  boxShadow: 'var(--shadow-sm)',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {/* Accent bar */}
                <div style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: '3px',
                  background: isConnected ? '#22c55e' : 'var(--border-color)',
                  transition: 'background var(--transition-fast)',
                }} />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
                    {/* Integration icon */}
                    <div style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: 'var(--radius-md)',
                      background: iconCfg.gradient,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'white',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      letterSpacing: '0.5px',
                      flexShrink: 0,
                    }}>
                      {iconCfg.label}
                    </div>
                    <div>
                      <h3 style={{ fontWeight: 600, fontSize: '1.05rem', marginBottom: '0.15rem' }}>
                        {integration.name}
                      </h3>
                      <Badge variant={isConnected ? 'success' : 'default'}>
                        {isConnected ? (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <CheckCircle2 size={12} /> Connected
                          </span>
                        ) : (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <XCircle size={12} /> Disconnected
                          </span>
                        )}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Sync info */}
                <div style={{ 
                  padding: '0.75rem',
                  backgroundColor: 'var(--bg-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  marginBottom: '1.25rem',
                  fontSize: '0.825rem',
                  color: 'var(--text-secondary)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                    <span>Last Synced</span>
                    <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                      {integration.lastSync 
                        ? new Date(integration.lastSync).toLocaleString() 
                        : 'Never'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Data Direction</span>
                    <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                      {isConnected ? 'Bi-directional' : '—'}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <Button 
                    variant={isConnected ? 'secondary' : 'primary'}
                    onClick={() => handleToggleConnect(integration)}
                    disabled={isConnecting}
                    style={{ flex: 1 }}
                  >
                    {isConnecting ? (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> 
                        {isConnected ? 'Disconnecting...' : 'Connecting...'}
                      </span>
                    ) : isConnected ? (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <Unlink size={14} /> Disconnect
                      </span>
                    ) : (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <Link2 size={14} /> Connect
                      </span>
                    )}
                  </Button>
                  {isConnected && (
                    <Button 
                      variant="secondary" 
                      onClick={() => showToast('info', 'Sync Triggered', `Syncing data with ${integration.name}...`)}
                    >
                      <RefreshCw size={14} />
                    </Button>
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
