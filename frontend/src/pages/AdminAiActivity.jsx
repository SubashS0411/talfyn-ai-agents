import React, { useState, useEffect } from 'react';
import { Activity, Bot, AlertCircle, FileText, CheckCircle2, ShieldAlert, Eye } from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Table } from '../components/Table/Table';
import { Badge } from '../components/Badge/Badge';
import { Button } from '../components/Button/Button';
import { Modal } from '../components/Modal/Modal';

export const AdminAiActivity = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/admin/ai-activity', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch data');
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

  const getConfidenceColor = (confidence) => {
    if (confidence > 0.9) return 'success';
    if (confidence > 0.7) return 'warning';
    return 'danger';
  };

  const columns = [
    { header: 'Date', render: (row) => new Date(row.date).toLocaleString() },
    { header: 'Company', accessor: 'company' },
    { 
      header: 'Task Type', 
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Bot size={16} color="var(--brand-primary)" />
          {row.type}
        </div>
      ) 
    },
    { header: 'Details', accessor: 'details' },
    { 
      header: 'AI Confidence', 
      render: (row) => (
        <Badge variant={getConfidenceColor(row.confidence)}>
          {(row.confidence * 100).toFixed(1)}%
        </Badge>
      ) 
    },
    { 
      header: 'Document Status', 
      render: (row) => <Badge variant={row.status === 'approved' ? 'success' : row.status === 'rejected' ? 'danger' : 'warning'}>{row.status.replace('_', ' ').toUpperCase()}</Badge> 
    },
    {
      header: 'Action',
      render: (row) => (
        <Button variant="secondary" onClick={() => setSelectedTask(row)} style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem' }}>
          <Eye size={14} style={{ marginRight: '0.35rem' }} /> Details
        </Button>
      )
    }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>AI Activity Logs</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Global view of all AI agent processing, confidence scores, and recommendations.</p>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : data.length === 0 ? (
        <EmptyState 
          icon={Activity}
          title="No AI Activity Found"
          description="The AI has not processed any invoices or expenses yet."
        />
      ) : (
        <Table columns={columns} data={data} />
      )}

      {/* Task Detail View Modal */}
      <Modal isOpen={!!selectedTask} onClose={() => setSelectedTask(null)} title="AI Task Execution Details">
        {selectedTask && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'var(--bg-secondary)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>{selectedTask.type}</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.825rem' }}>Organization: {selectedTask.company} • {new Date(selectedTask.date).toLocaleString()}</p>
              </div>
              <Badge variant={selectedTask.status === 'approved' ? 'success' : selectedTask.status === 'rejected' ? 'danger' : 'warning'}>
                {selectedTask.status.toUpperCase()}
              </Badge>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
              <div style={{ padding: '1rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Confidence Score</span>
                <p style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--brand-primary)', marginTop: '0.25rem' }}>
                  {(selectedTask.confidence * 100).toFixed(1)}%
                </p>
              </div>
              <div style={{ padding: '1rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Assessed Risk Level</span>
                <div style={{ marginTop: '0.25rem' }}>
                  <Badge variant={selectedTask.risk_level === 'high' ? 'danger' : selectedTask.risk_level === 'medium' ? 'warning' : 'success'}>
                    {(selectedTask.risk_level || 'low').toUpperCase()}
                  </Badge>
                </div>
              </div>
            </div>

            <div>
              <h4 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <FileText size={16} color="var(--brand-primary)" />
                Execution Findings & Violations
              </h4>
              {selectedTask.findings && selectedTask.findings.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {selectedTask.findings.map((f, i) => (
                    <div key={i} style={{ padding: '0.75rem', backgroundColor: '#fff', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                      <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{f.title || 'Check Finding'}</div>
                      <div style={{ fontSize: '0.825rem', color: 'var(--text-secondary)' }}>{f.description || f}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>No anomalies or policy violations detected.</p>
              )}
            </div>

            <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 'var(--radius-md)', padding: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                <Bot size={18} color="#2563eb" />
                <span style={{ fontWeight: 600, color: '#1e40af', fontSize: '0.9rem' }}>AI Agent Recommendation</span>
              </div>
              <p style={{ fontSize: '0.95rem', fontWeight: 600, color: '#1e3a8a', marginBottom: '0.25rem' }}>
                {selectedTask.recommendation || 'Proceed with Standard Workflow'}
              </p>
              <p style={{ fontSize: '0.825rem', color: '#3b82f6' }}>
                {selectedTask.recommendationReason || 'Confidence checks cleared with no threshold exceptions.'}
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
              <Button onClick={() => setSelectedTask(null)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
