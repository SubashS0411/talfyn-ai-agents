import React, { useState, useEffect } from 'react';
import { Landmark, RefreshCw } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Table } from '../components/Table/Table';
import { Badge } from '../components/Badge/Badge';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { showToast } from '../components/Toast/Toast';

export const BankReconciliation = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState(null);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/bank/transactions', {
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

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/bank/upload', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to sync bank feed');
      await fetchData();
      showToast('success', 'Bank Feed Synced', 'Successfully pulled and auto-reconciled latest transactions.');
    } catch (err) {
      showToast('error', 'Sync Failed', err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const getStatusBadge = (status) => {
    switch(status) {
      case 'matched': return <Badge variant="success">Matched</Badge>;
      case 'unmatched': return <Badge variant="warning">Unmatched</Badge>;
      case 'needs_review': return <Badge variant="danger">Needs Review</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  const columns = [
    { header: 'Date', render: (row) => new Date(row.date).toLocaleDateString() },
    { header: 'Description', render: (row) => (
      <div>
        <div>{row.description}</div>
        {row.aiMatchExplanation && <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px' }}><strong>Qwen AI:</strong> {row.aiMatchExplanation}</div>}
      </div>
    ) },
    { header: 'Type', render: (row) => <Badge variant={row.type === 'credit' ? 'success' : 'default'}>{row.type.toUpperCase()}</Badge> },
    { header: 'Amount', render: (row) => `$${row.amount.toFixed(2)}` },
    { header: 'Status', render: (row) => getStatusBadge(row.status) },
    { header: 'AI Match Confidence', render: (row) => row.aiMatchConfidence ? `${(row.aiMatchConfidence * 100).toFixed(0)}%` : '-' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Bank Reconciliation</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Match bank transactions to ledger entries automatically using AI.</p>
        </div>
        <Button onClick={handleSync} disabled={isSyncing}>
          <RefreshCw size={18} style={{ marginRight: '0.5rem', animation: isSyncing ? 'spin 1s linear infinite' : 'none' }} />
          {isSyncing ? 'Syncing Feed...' : 'Sync Bank Feed'}
        </Button>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading transactions...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : data.length === 0 ? (
        <EmptyState 
          icon={Landmark}
          title="No Bank Transactions"
          description="Your bank feed is empty. Sync with your bank to pull in the latest transactions."
          action={<Button onClick={handleSync}>Sync Bank Feed Now</Button>}
        />
      ) : (
        <Table columns={columns} data={data} />
      )}
    </div>
  );
};
