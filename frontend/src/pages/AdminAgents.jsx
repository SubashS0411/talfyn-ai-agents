import React, { useState, useEffect } from 'react';
import { Bot, Cpu, CheckCircle2, AlertTriangle, Play, RefreshCw } from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Button } from '../components/Button/Button';
import { Modal } from '../components/Modal/Modal';
import { Badge } from '../components/Badge/Badge';
import { showToast } from '../components/Toast/Toast';

export const AdminAgents = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modal State
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [diagnosticResult, setDiagnosticResult] = useState(null);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/admin/agents', {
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

  const handleConfigure = (agent) => {
    setSelectedAgent(agent);
    setDiagnosticResult(null);
    setIsModalOpen(true);
  };

  const handleRunDiagnostic = async () => {
    if (!selectedAgent) return;
    setIsTesting(true);
    setDiagnosticResult(null);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch(`http://localhost:8000/api/admin/agents/${selectedAgent.id}/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || 'Diagnostic test failed');
      }

      const result = await res.json();
      setDiagnosticResult(result);
      showToast('success', 'Diagnostic Test Passed', `${selectedAgent.name} responded in ${result.latency}.`);
      fetchData(); // Refresh counts / health
    } catch (err) {
      setDiagnosticResult({
        status: 'Error',
        latency: 'N/A',
        message: err.message
      });
      showToast('error', 'Diagnostic Failed', err.message);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>AI Agents</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Configure, diagnose, and monitor autonomous AI agent infrastructure.</p>
        </div>
        <Button variant="secondary" onClick={fetchData} disabled={isLoading}>
          <RefreshCw size={16} style={{ marginRight: '0.5rem' }} />
          Refresh Status
        </Button>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading agents...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : data.length === 0 ? (
        <EmptyState 
          icon={Bot}
          title="No Data Found"
          description="There is currently no AI agent data to display."
        />
      ) : (
        <div className="card" style={{ overflowX: 'auto', backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <table className="table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #eee' }}>
                <th style={{ padding: '12px 16px' }}>Agent Name</th>
                <th style={{ padding: '12px 16px' }}>Model Pipeline</th>
                <th style={{ padding: '12px 16px' }}>Version</th>
                <th style={{ padding: '12px 16px' }}>Status</th>
                <th style={{ padding: '12px 16px' }}>Tasks Processed</th>
                <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.map(agent => (
                <tr key={agent.id} style={{ borderBottom: '1px solid #f9f9f9' }}>
                  <td style={{ padding: '12px 16px', fontWeight: 500 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ padding: '0.5rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', color: 'var(--brand-primary)' }}>
                        <Bot size={18} />
                      </div>
                      <div>
                        <div>{agent.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{agent.id}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {agent.modelType || 'NLP Classifier'}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <span className="badge badge-gray">{agent.version}</span>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <Badge variant={agent.status === 'Healthy' ? 'success' : agent.status === 'Idle' ? 'gray' : 'warning'}>
                      {agent.status}
                    </Badge>
                  </td>
                  <td style={{ padding: '12px 16px', fontWeight: 600 }}>{agent.tasksProcessed.toLocaleString()}</td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <Button variant="ghost" size="sm" onClick={() => handleConfigure(agent)}>
                      Configure
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Agent Configuration & Diagnostics Modal */}
      {selectedAgent && (
        <Modal 
          isOpen={isModalOpen} 
          onClose={() => setIsModalOpen(false)} 
          title={`Agent Configuration: ${selectedAgent.name}`}
          maxWidth="600px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ padding: '0.75rem', backgroundColor: '#fff', borderRadius: 'var(--radius-md)', color: 'var(--brand-primary)', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                <Bot size={28} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>{selectedAgent.name}</h3>
                  <Badge variant={selectedAgent.status === 'Healthy' ? 'success' : selectedAgent.status === 'Idle' ? 'gray' : 'warning'}>
                    {selectedAgent.status}
                  </Badge>
                </div>
                <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                  {selectedAgent.description || 'Core processing agent for Talfyn AI platform.'}
                </p>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div style={{ padding: '0.85rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Model Pipeline</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, marginTop: '0.25rem' }}>{selectedAgent.modelType || 'PaddleOCR + LayoutLM'}</div>
              </div>

              <div style={{ padding: '0.85rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Tasks Processed</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, marginTop: '0.25rem' }}>{selectedAgent.tasksProcessed.toLocaleString()} operations</div>
              </div>
            </div>

            {/* Diagnostics Section */}
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1.25rem' }}>
              <h4 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Cpu size={18} color="var(--brand-primary)" />
                Subsystem Diagnostics & Health Check
              </h4>
              <p style={{ fontSize: '0.825rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                Ping the agent worker thread, verify inference pipeline readiness, and log diagnostic entry to the audit trail.
              </p>

              <Button 
                variant="primary" 
                onClick={handleRunDiagnostic} 
                disabled={isTesting}
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
              >
                {isTesting ? <RefreshCw size={16} className="spin" /> : <Play size={16} />}
                {isTesting ? 'Executing Diagnostic Self-Test...' : 'Run Diagnostic Self-Test'}
              </Button>

              {diagnosticResult && (
                <div style={{ marginTop: '1rem', padding: '1rem', backgroundColor: diagnosticResult.status === 'Healthy' ? '#f0fdf4' : '#fef2f2', border: `1px solid ${diagnosticResult.status === 'Healthy' ? '#bbf7d0' : '#fecaca'}`, borderRadius: 'var(--radius-md)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, color: diagnosticResult.status === 'Healthy' ? '#166534' : '#991b1b', marginBottom: '0.35rem' }}>
                    {diagnosticResult.status === 'Healthy' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
                    <span>Test Result: {diagnosticResult.status}</span>
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    <div>Latency: <strong>{diagnosticResult.latency}</strong></div>
                    <div style={{ marginTop: '0.25rem' }}>{diagnosticResult.message}</div>
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
              <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Close</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
