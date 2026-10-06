import React, { useState, useEffect } from 'react';
import { Activity, Bot, AlertCircle } from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Table } from '../components/Table/Table';
import { Badge } from '../components/Badge/Badge';

export const AdminAiActivity = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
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
    }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>AI Activity Logs</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Global view of all AI agent processing.</p>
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
    </div>
  );
};
