import React, { useState, useEffect } from 'react';
import { 
  Puzzle, 
  RefreshCw, 
  AlertCircle, 
  Sparkles, 
  Check, 
  ShieldCheck,
  Zap,
  CheckCircle2,
  ExternalLink,
  Sliders,
  Database,
  Unlink,
  Key,
  Building2,
  Clock,
  Landmark,
  CreditCard
} from 'lucide-react';
import { Badge } from '../components/Badge/Badge';
import { Button } from '../components/Button/Button';
import { Modal } from '../components/Modal/Modal';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { showToast } from '../components/Toast/Toast';

const integrationIcons = {
  quickbooks: { gradient: 'linear-gradient(135deg, #2ca01c, #85b300)', label: 'QB', icon: Building2 },
  xero: { gradient: 'linear-gradient(135deg, #13b5ea, #0078c1)', label: 'XE', icon: Building2 },
  sap: { gradient: 'linear-gradient(135deg, #0078d4, #1e3a8a)', label: 'SAP', icon: Database },
  stripe: { gradient: 'linear-gradient(135deg, #635bff, #a259ff)', label: 'ST', icon: CreditCard },
  plaid: { gradient: 'linear-gradient(135deg, #111827, #374151)', label: 'PL', icon: Landmark }
};

export const Integrations = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Connection modal state
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [activeIntegration, setActiveIntegration] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [syncingMap, setSyncingMap] = useState({});

  // Connect form
  const [formData, setFormData] = useState({
    environment: 'sandbox',
    apiKey: '',
    realmId: '',
    syncFrequency: 'Every 6 Hours'
  });

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/integrations', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        throw new Error('Failed to fetch integrations');
      }
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error(err);
      setError('Could not load integrations. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openConnectModal = (integration) => {
    setActiveIntegration(integration);
    setFormData({
      environment: integration.environment || 'sandbox',
      apiKey: '',
      realmId: integration.realmId || '',
      syncFrequency: integration.syncFrequency || 'Every 6 Hours'
    });
    setConnectModalOpen(true);
  };

  const autoFillDemoCredentials = () => {
    if (!activeIntegration) return;
    const prefix = activeIntegration.key;
    const demoKey = `${prefix}_sb_live_ak_${Math.random().toString(36).substring(2, 10)}`;
    const demoRealm = `${prefix.toUpperCase()}-REALM-${Math.floor(100000 + Math.random() * 900000)}`;
    
    setFormData({
      ...formData,
      environment: 'sandbox',
      apiKey: demoKey,
      realmId: demoRealm
    });

    showToast('info', 'Demo Credentials Populated', 'Pre-filled realistic sandbox testing keys.');
  };

  const handleConnectSubmit = async (e) => {
    e.preventDefault();
    if (!activeIntegration) return;

    try {
      setIsSubmitting(true);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch(`http://localhost:8000/api/integrations/${activeIntegration.key}/connect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          environment: formData.environment,
          apiKey: formData.apiKey || `${activeIntegration.key}_sb_test_demo_key`,
          realmId: formData.realmId || `${activeIntegration.key.toUpperCase()}-REALM-9912`,
          syncFrequency: formData.syncFrequency
        })
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to connect');
      }

      const resJson = await res.json();
      showToast('success', 'Platform Connected', resJson.message);
      setConnectModalOpen(false);
      fetchData();
    } catch (err) {
      showToast('error', 'Connection Error', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSyncNow = async (integration, e) => {
    if (e) e.stopPropagation();
    try {
      setSyncingMap(prev => ({ ...prev, [integration.key]: true }));
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch(`http://localhost:8000/api/integrations/${integration.key}/sync`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || 'Sync failed');
      }

      const resJson = await res.json();
      showToast('success', 'Sync Completed', resJson.message);
      fetchData();
    } catch (err) {
      showToast('error', 'Sync Failed', err.message);
    } finally {
      setSyncingMap(prev => ({ ...prev, [integration.key]: false }));
    }
  };

  const handleDisconnect = async (integration, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(`Are you sure you want to disconnect ${integration.name}? Live data synchronization will pause.`)) {
      return;
    }

    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch(`http://localhost:8000/api/integrations/${integration.key}/disconnect`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!res.ok) throw new Error('Disconnect failed');
      const resJson = await res.json();
      showToast('info', 'Disconnected', resJson.message);
      fetchData();
    } catch (err) {
      showToast('error', 'Error', err.message);
    }
  };

  const connectedCount = data.filter(d => d.status === 'connected').length;
  const totalSynced = data.reduce((acc, curr) => acc + (curr.syncedRecords || 0), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '1400px', margin: '0 auto', paddingBottom: '3rem' }}>
      
      {/* Page Header */}
      <header>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 700, marginBottom: '0.25rem', color: '#0f172a' }}>
              Company Integrations Hub
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              Connect your accounting platforms, ERP systems, and bank aggregators to automatically synchronize financial telemetry.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <Button variant="secondary" onClick={fetchData} disabled={isLoading}>
              <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} style={{ marginRight: '0.4rem' }} />
              Refresh
            </Button>
          </div>
        </div>
      </header>

      {/* KPI & Status Banner */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: '1rem'
      }}>
        <div style={{
          background: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          padding: '1.15rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
        }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '10px',
            background: connectedCount > 0 ? '#dcfce7' : '#f1f5f9',
            color: connectedCount > 0 ? '#15803d' : '#64748b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Zap size={22} />
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              Active Connectors
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a' }}>
              {connectedCount} <span style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: 400 }}>of {data.length} connected</span>
            </div>
          </div>
        </div>

        <div style={{
          background: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          padding: '1.15rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
        }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '10px',
            background: '#e0f2fe',
            color: '#0284c7',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <Database size={22} />
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              Total Synced Ledger Items
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a' }}>
              {totalSynced.toLocaleString()}
            </div>
          </div>
        </div>

        <div style={{
          background: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          padding: '1.15rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
        }}>
          <div style={{
            width: '44px',
            height: '44px',
            borderRadius: '10px',
            background: '#fef3c7',
            color: '#d97706',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}>
            <ShieldCheck size={22} />
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              Integration Protocol
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#0f172a' }}>
              Sandbox & Live REST / OAuth2
            </div>
          </div>
        </div>
      </div>

      {/* Info notice banner */}
      <div style={{
        padding: '1rem 1.25rem',
        backgroundColor: '#f8fafc',
        border: '1px solid #e2e8f0',
        borderRadius: 'var(--radius-md)',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '0.85rem',
        color: '#334155'
      }}>
        <Sparkles size={20} style={{ flexShrink: 0, marginTop: '2px', color: '#0284c7' }} />
        <div style={{ fontSize: '0.875rem', lineHeight: 1.5 }}>
          <strong style={{ color: '#0f172a', display: 'block', marginBottom: '0.15rem' }}>
            Interactive Connection & Sandbox Ingestion Active
          </strong>
          You can connect any connector below in <strong>Sandbox Mode</strong> (with pre-filled demo keys) or enter production API credentials. Connected platforms will sync journal entries, POs, and transactions into your ledger and multi-agent reconciliation pipeline.
        </div>
      </div>
      
      {isLoading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading integrations...</div>
      ) : error ? (
        <div style={{ padding: '1.25rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : data.length === 0 ? (
        <EmptyState 
          icon={Puzzle}
          title="No Integrations Available"
          description="Integration options will appear here once loaded from the backend."
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem' }}>
          {data.map(integration => {
            const iconCfg = integrationIcons[integration.key] || { gradient: 'linear-gradient(135deg, #0284c7, #0369a1)', label: integration.name?.charAt(0) || '?', icon: Building2 };
            const isConnected = integration.status === 'connected';
            const isSyncing = !!syncingMap[integration.key];

            return (
              <div 
                key={integration.key} 
                style={{ 
                  backgroundColor: '#ffffff', 
                  border: isConnected ? '1.5px solid #10b981' : '1px solid #e2e8f0',
                  borderRadius: '14px',
                  padding: '1.5rem',
                  transition: 'all 0.2s ease',
                  boxShadow: isConnected ? '0 4px 14px rgba(16, 185, 129, 0.12)' : '0 1px 4px rgba(0,0,0,0.05)',
                  position: 'relative',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                {/* Top Accent line */}
                <div style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: '4px',
                  background: isConnected ? 'linear-gradient(90deg, #10b981, #059669)' : 'linear-gradient(90deg, #cbd5e1, #94a3b8)',
                }} />

                <div>
                  {/* Top Bar: Icon, Name & Status Badge */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                      <div style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: '10px',
                        background: iconCfg.gradient,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontWeight: 700,
                        fontSize: '0.9rem',
                        letterSpacing: '0.5px',
                        flexShrink: 0,
                        boxShadow: '0 2px 6px rgba(0,0,0,0.15)'
                      }}>
                        {iconCfg.label}
                      </div>
                      <div>
                        <h3 style={{ fontWeight: 700, fontSize: '1.1rem', margin: 0, color: '#0f172a' }}>
                          {integration.name}
                        </h3>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', marginTop: '2px' }}>
                          {integration.category}
                        </div>
                      </div>
                    </div>

                    {isConnected ? (
                      <span style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '4px 10px',
                        borderRadius: '16px',
                        background: '#dcfce7',
                        color: '#15803d',
                        fontSize: '0.78rem',
                        fontWeight: 700
                      }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#16a34a', display: 'inline-block' }}></span>
                        Connected
                      </span>
                    ) : (
                      <span style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        padding: '4px 10px',
                        borderRadius: '16px',
                        background: '#f1f5f9',
                        color: '#64748b',
                        fontSize: '0.78rem',
                        fontWeight: 600
                      }}>
                        Not Connected
                      </span>
                    )}
                  </div>

                  {/* Description */}
                  <p style={{ fontSize: '0.875rem', color: '#475569', lineHeight: 1.5, margin: '0 0 1.25rem 0' }}>
                    {integration.description}
                  </p>

                  {/* Telemetry / Status Box */}
                  <div style={{ 
                    padding: '0.85rem 1rem',
                    backgroundColor: isConnected ? '#f0fdf4' : '#f8fafc',
                    borderRadius: '8px',
                    border: isConnected ? '1px solid #bbf7d0' : '1px solid #e2e8f0',
                    marginBottom: '1.25rem',
                    fontSize: '0.825rem',
                    color: '#334155'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                      <span style={{ color: '#64748b' }}>Environment</span>
                      <span style={{ fontWeight: 600, textTransform: 'capitalize', color: isConnected ? '#15803d' : '#475569' }}>
                        {integration.environment || 'Sandbox'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                      <span style={{ color: '#64748b' }}>Synced Records</span>
                      <span style={{ fontWeight: 700, color: isConnected ? '#0f172a' : '#64748b' }}>
                        {integration.syncedRecords ? `${integration.syncedRecords} records` : '0 records'}
                      </span>
                    </div>

                    {isConnected && integration.apiKeyMasked && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                        <span style={{ color: '#64748b' }}>Key / Token</span>
                        <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0369a1' }}>
                          {integration.apiKeyMasked}
                        </span>
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#64748b' }}>Last Synced</span>
                      <span style={{ fontWeight: 500, color: '#334155' }}>
                        {integration.lastSync ? new Date(integration.lastSync).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : 'Never'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions Row */}
                <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
                  {isConnected ? (
                    <>
                      <button
                        type="button"
                        onClick={(e) => handleSyncNow(integration, e)}
                        disabled={isSyncing}
                        style={{
                          flex: 1,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.4rem',
                          padding: '0.55rem 1rem',
                          borderRadius: '8px',
                          border: 'none',
                          background: '#0284c7',
                          color: '#ffffff',
                          fontWeight: 600,
                          fontSize: '0.85rem',
                          cursor: isSyncing ? 'not-allowed' : 'pointer'
                        }}
                      >
                        <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} />
                        {isSyncing ? 'Syncing...' : 'Sync Now'}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => handleDisconnect(integration, e)}
                        title="Disconnect Integration"
                        style={{
                          padding: '0.55rem 0.85rem',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          color: '#dc2626',
                          fontWeight: 600,
                          fontSize: '0.85rem',
                          cursor: 'pointer'
                        }}
                      >
                        <Unlink size={14} />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openConnectModal(integration)}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
                        padding: '0.6rem 1rem',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#0f172a',
                        color: '#ffffff',
                        fontWeight: 600,
                        fontSize: '0.85rem',
                        cursor: 'pointer',
                        transition: 'background 0.15s ease'
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = '#1e293b'}
                      onMouseLeave={e => e.currentTarget.style.background = '#0f172a'}
                    >
                      <Zap size={14} color="#38bdf8" /> Connect {integration.name}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Connect Integration Modal */}
      {connectModalOpen && activeIntegration && (
        <Modal 
          isOpen={connectModalOpen} 
          onClose={() => setConnectModalOpen(false)}
          title={`Connect ${activeIntegration.name}`}
        >
          <form onSubmit={handleConnectSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '0.5rem 0' }}>
            
            {/* Header / Icon */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', paddingBottom: '0.5rem', borderBottom: '1px solid #e2e8f0' }}>
              <div style={{
                width: '44px',
                height: '44px',
                borderRadius: '10px',
                background: integrationIcons[activeIntegration.key]?.gradient || '#0284c7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                fontWeight: 700
              }}>
                {integrationIcons[activeIntegration.key]?.label || 'CN'}
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' }}>
                  {activeIntegration.name} Integration Setup
                </h3>
                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  {activeIntegration.category} Connector
                </div>
              </div>
            </div>

            {/* Quick Demo Pre-fill Button */}
            <div style={{
              background: '#f0f9ff',
              border: '1px dashed #7dd3fc',
              borderRadius: '8px',
              padding: '0.75rem 1rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.5rem'
            }}>
              <div style={{ fontSize: '0.825rem', color: '#0369a1' }}>
                Want to test immediately without developer credentials?
              </div>
              <button
                type="button"
                onClick={autoFillDemoCredentials}
                style={{
                  background: '#0284c7',
                  color: '#ffffff',
                  border: 'none',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <Zap size={12} /> Auto-Fill Demo Keys
              </button>
            </div>

            {/* Environment Toggle */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                Environment
              </label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, environment: 'sandbox' })}
                  style={{
                    flex: 1,
                    padding: '0.5rem',
                    borderRadius: '6px',
                    fontSize: '0.825rem',
                    fontWeight: 600,
                    border: formData.environment === 'sandbox' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                    background: formData.environment === 'sandbox' ? '#f0f9ff' : '#ffffff',
                    color: formData.environment === 'sandbox' ? '#0369a1' : '#64748b',
                    cursor: 'pointer'
                  }}
                >
                  🧪 Sandbox (Recommended for Testing)
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, environment: 'production' })}
                  style={{
                    flex: 1,
                    padding: '0.5rem',
                    borderRadius: '6px',
                    fontSize: '0.825rem',
                    fontWeight: 600,
                    border: formData.environment === 'production' ? '2px solid #0284c7' : '1px solid #cbd5e1',
                    background: formData.environment === 'production' ? '#f0f9ff' : '#ffffff',
                    color: formData.environment === 'production' ? '#0369a1' : '#64748b',
                    cursor: 'pointer'
                  }}
                >
                  🚀 Production API
                </button>
              </div>
            </div>

            {/* API Key / Client Secret */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                API Key / Client ID <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="text"
                required
                placeholder={formData.environment === 'sandbox' ? 'e.g. qb_sand_ak_98124890' : 'e.g. prod_live_key_...'}
                value={formData.apiKey}
                onChange={e => setFormData({ ...formData, apiKey: e.target.value })}
                style={{
                  padding: '0.55rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.875rem',
                  fontFamily: 'monospace'
                }}
              />
            </div>

            {/* Realm ID / Tenant Key */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                Company Realm / Tenant ID
              </label>
              <input
                type="text"
                placeholder="e.g. REALM-991248"
                value={formData.realmId}
                onChange={e => setFormData({ ...formData, realmId: e.target.value })}
                style={{
                  padding: '0.55rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.875rem'
                }}
              />
            </div>

            {/* Sync Frequency */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                Sync Frequency
              </label>
              <select
                value={formData.syncFrequency}
                onChange={e => setFormData({ ...formData, syncFrequency: e.target.value })}
                style={{
                  padding: '0.55rem 0.75rem',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '0.875rem'
                }}
              >
                <option value="Every 1 Hour">Every 1 Hour (High Frequency)</option>
                <option value="Every 6 Hours">Every 6 Hours (Recommended)</option>
                <option value="Daily at Midnight">Daily at Midnight</option>
                <option value="Real-time Webhook Stream">Real-time Webhook Stream</option>
              </select>
            </div>

            {/* Submit / Cancel Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid #e2e8f0' }}>
              <Button type="button" variant="secondary" onClick={() => setConnectModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={isSubmitting}>
                {isSubmitting ? 'Authenticating & Connecting...' : 'Connect & Start Sync'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
