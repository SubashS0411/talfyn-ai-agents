import React, { useState, useEffect } from 'react';
import { 
  Puzzle, 
  RefreshCw, 
  AlertCircle, 
  Hammer, 
  Sparkles, 
  Bell, 
  Check, 
  ShieldCheck,
  Zap
} from 'lucide-react';
import { Badge } from '../components/Badge/Badge';
import { Button } from '../components/Button/Button';
import { Modal } from '../components/Modal/Modal';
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
  const [devModalOpen, setDevModalOpen] = useState(false);
  const [selectedIntegration, setSelectedIntegration] = useState(null);
  const [notifiedIntegrations, setNotifiedIntegrations] = useState({});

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

  const handleIntegrationClick = (integration, e) => {
    if (e) e.stopPropagation();
    setSelectedIntegration(integration);
    setDevModalOpen(true);
    showToast(
      'info',
      'Future Work',
      `${integration.name} connector is scheduled as future work. Reconciliation currently uses statement file ingestion.`
    );
  };

  const handleNotifyMe = (integrationId, integrationName) => {
    setNotifiedIntegrations(prev => ({ ...prev, [integrationId]: true }));
    showToast(
      'success',
      'Notification Saved',
      `You will be notified when ${integrationName} integration is ready for deployment.`
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Company Integrations</h1>
            <p style={{ color: 'var(--text-secondary)' }}>Connect your accounting platforms, ERP systems, and bank accounts to sync financial data.</p>
          </div>
          <Badge variant="warning" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Hammer size={14} /> Future Work
            </span>
          </Badge>
        </div>
      </header>

      {/* Info notice banner */}
      <div style={{
        padding: '1rem 1.25rem',
        backgroundColor: 'rgba(245, 158, 11, 0.08)',
        border: '1px solid rgba(245, 158, 11, 0.25)',
        borderRadius: 'var(--radius-md)',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '0.85rem',
        color: '#b45309'
      }}>
        <AlertCircle size={20} style={{ flexShrink: 0, marginTop: '2px', color: '#d97706' }} />
        <div style={{ fontSize: '0.9rem', lineHeight: 1.5 }}>
          <strong style={{ color: '#92400e', display: 'block', marginBottom: '0.2rem' }}>
            Platform Architecture Notice: Third-Party Connectors (Future Work)
          </strong>
          Third-party accounting and ERP connectors (QuickBooks, Xero, SAP ERP) are categorized as Future Work. Direct reconciliation in Talfyn AI is actively performed via direct statement upload (CSV/JSON) and autonomous multi-agent validation.
        </div>
      </div>
      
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
            const isNotified = !!notifiedIntegrations[integration.id];

            return (
              <div 
                key={integration.id} 
                onClick={(e) => handleIntegrationClick(integration, e)}
                style={{ 
                  backgroundColor: 'var(--bg-surface)', 
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '1.5rem',
                  transition: 'all 0.2s ease',
                  boxShadow: 'var(--shadow-sm)',
                  position: 'relative',
                  overflow: 'hidden',
                  cursor: 'pointer'
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.borderColor = 'rgba(245, 158, 11, 0.5)';
                  e.currentTarget.style.boxShadow = '0 6px 16px rgba(0, 0, 0, 0.08)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.borderColor = 'var(--border-color)';
                  e.currentTarget.style.boxShadow = 'var(--shadow-sm)';
                }}
              >
                {/* Accent bar */}
                <div style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: '3px',
                  background: 'linear-gradient(90deg, #f59e0b, #eab308)',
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
                      <Badge variant="warning">
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Hammer size={12} /> Under Development
                        </span>
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Development details */}
                <div style={{ 
                  padding: '0.75rem',
                  backgroundColor: 'var(--bg-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  marginBottom: '1.25rem',
                  fontSize: '0.825rem',
                  color: 'var(--text-secondary)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                    <span>Connector Status</span>
                    <span style={{ fontWeight: 600, color: '#d97706' }}>
                      In Development
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                    <span>Protocol</span>
                    <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                      OAuth 2.0 / Webhooks
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Planned Sync</span>
                    <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                      Bi-directional GL
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <Button 
                    variant="primary"
                    onClick={(e) => handleIntegrationClick(integration, e)}
                    style={{ 
                      flex: 1, 
                      backgroundColor: '#f59e0b', 
                      borderColor: '#d97706',
                      color: '#ffffff'
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}>
                      <Hammer size={14} /> Future Work (Roadmap)
                    </span>
                  </Button>
                  <Button 
                    variant="secondary" 
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNotifyMe(integration.id, integration.name);
                    }}
                    title={isNotified ? 'Subscribed for updates' : 'Notify me when ready'}
                  >
                    {isNotified ? <Check size={14} color="#10b981" /> : <Bell size={14} />}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Under Development Modal */}
      <Modal 
        isOpen={devModalOpen} 
        onClose={() => setDevModalOpen(false)}
        title="Third-Party Connector (Future Work)"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '0.5rem 0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{
              width: '52px',
              height: '52px',
              borderRadius: '50%',
              backgroundColor: 'rgba(245, 158, 11, 0.15)',
              border: '2px solid rgba(245, 158, 11, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#d97706',
              flexShrink: 0
            }}>
              <Hammer size={26} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.2rem' }}>
                {selectedIntegration?.name || 'Third-Party'} Connector
              </h3>
              <Badge variant="warning">
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <Sparkles size={12} /> Scheduled as Future Work
                </span>
              </Badge>
            </div>
          </div>

          <p style={{ color: 'var(--text-secondary)', fontSize: '0.925rem', lineHeight: 1.6 }}>
            Direct API integration and live synchronization with <strong>{selectedIntegration?.name || 'this provider'}</strong> is scheduled as future work on the product roadmap. The active version of Talfyn AI processes real transactions directly through multi-format statement ingestion and ledger 3-way matching.
          </p>

          <div style={{
            backgroundColor: 'var(--bg-subtle)',
            borderRadius: 'var(--radius-md)',
            padding: '1rem',
            border: '1px solid var(--border-color)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
            fontSize: '0.85rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
              <ShieldCheck size={16} color="#10b981" />
              <span><strong>End-to-End Encryption:</strong> Bank-grade OAuth 2.0 authorization with token rotation</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
              <Zap size={16} color="#3b82f6" />
              <span><strong>Real-time Webhook Ingestion:</strong> Immediate invoice, bill, and transaction sync</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
              <RefreshCw size={16} color="#8b5cf6" />
              <span><strong>Automated Reconciliation:</strong> Direct ledger posting into Talfyn AI Agent pipelines</span>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
            <Button 
              variant="secondary" 
              onClick={() => setDevModalOpen(false)}
            >
              Close
            </Button>
            <Button 
              variant="primary"
              onClick={() => {
                if (selectedIntegration) {
                  handleNotifyMe(selectedIntegration.id, selectedIntegration.name);
                }
                setDevModalOpen(false);
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Bell size={14} /> Notify Me on Release
              </span>
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
