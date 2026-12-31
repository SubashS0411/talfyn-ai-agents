import React, { useState, useEffect } from 'react';
import { 
  Landmark, RefreshCw, Upload, Download, Trash2, Eye, 
  CheckCircle2, AlertTriangle, HelpCircle, FileSpreadsheet, ArrowDownUp 
} from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Table } from '../components/Table/Table';
import { Badge } from '../components/Badge/Badge';
import { Modal } from '../components/Modal/Modal';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { showToast } from '../components/Toast/Toast';

export const BankReconciliation = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState(null);
  const [filterTab, setFilterTab] = useState('all');

  // Modals state
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [selectedTxn, setSelectedTxn] = useState(null);
  const [statementFile, setStatementFile] = useState(null);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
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

  // Sync Bank Feed (NO MOCK DATA)
  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/bank/sync', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to sync bank feed');
      const result = await res.json();
      await fetchData();
      showToast('success', 'Bank Feed Checked', result.message || 'Bank feed synced successfully.');
    } catch (err) {
      showToast('error', 'Sync Failed', err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  // Upload Real Bank Statement (CSV / JSON)
  const handleUploadStatement = async (e) => {
    e.preventDefault();
    if (!statementFile) {
      showToast('error', 'No file selected', 'Please choose a bank statement CSV or JSON file.');
      return;
    }

    setIsUploading(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const formData = new FormData();
      formData.append('statement', statementFile);

      const res = await fetch('http://localhost:8000/api/bank/upload-statement', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Failed to process statement');

      showToast('success', 'Statement Imported', result.message || 'Transactions uploaded and auto-reconciled.');
      setIsUploadModalOpen(false);
      setStatementFile(null);
      await fetchData();
    } catch (err) {
      showToast('error', 'Upload Failed', err.message);
    } finally {
      setIsUploading(false);
    }
  };

  // Download Sample Bank Statement CSV
  const handleDownloadSample = async () => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/bank/sample-csv', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to download sample');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sample_bank_statement.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast('info', 'Sample Downloaded', 'Use this CSV template to upload real transactions.');
    } catch (err) {
      showToast('error', 'Download Error', err.message);
    }
  };

  // Clear mock / test transactions
  const handleClearTransactions = async () => {
    if (!window.confirm('Clear all bank transactions to reset the feed? (This removes previous mock/test data so you can import clean real bank statements)')) return;
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/bank/transactions', {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to clear transactions');
      const result = await res.json();
      showToast('success', 'Feed Cleared', result.message || 'All transactions cleared.');
      await fetchData();
    } catch (err) {
      showToast('error', 'Error', err.message);
    }
  };


  // Manually reconcile a transaction
  const handleReconcileTxn = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch(`http://localhost:8000/api/bank/transactions/${id}/reconcile`, {
        method: 'PUT',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      if (!res.ok) throw new Error('Failed to reconcile transaction');
      showToast('success', 'Reconciled', 'Transaction successfully matched to company ledger.');
      await fetchData();
    } catch (err) {
      showToast('error', 'Reconciliation Error', err.message);
    }
  };

  const getStatusBadge = (status) => {
    switch(status) {
      case 'matched': return <Badge variant="success">Matched</Badge>;
      case 'unmatched': return <Badge variant="warning">Unmatched</Badge>;
      case 'needs_review': return <Badge variant="danger">Needs Review</Badge>;
      case 'exception': return <Badge variant="danger">Exception</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  // Filter tabs
  const filteredData = data.filter(txn => {
    if (filterTab === 'all') return true;
    if (filterTab === 'matched') return txn.status === 'matched';
    if (filterTab === 'unmatched') return txn.status === 'unmatched';
    if (filterTab === 'needs_review') return txn.status === 'needs_review' || txn.status === 'exception';
    return true;
  });

  const columns = [
    { header: 'Date', render: (row) => new Date(row.date).toLocaleDateString() },
    { 
      header: 'Description', 
      render: (row) => (
        <div>
          <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{row.description}</div>
          {row.aiMatchExplanation && (
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px', maxWidth: '420px', lineHeight: 1.3 }}>
              <strong>AI:</strong> {row.aiMatchExplanation}
            </div>
          )}
        </div>
      ) 
    },
    { 
      header: 'Type', 
      render: (row) => <Badge variant={row.type === 'credit' ? 'success' : 'default'}>{row.type.toUpperCase()}</Badge> 
    },
    { 
      header: 'Amount', 
      render: (row) => <span style={{ fontWeight: 600 }}>₹{Number(row.amount).toFixed(2)}</span> 
    },
    { 
      header: 'Status', 
      render: (row) => getStatusBadge(row.status) 
    },
    { 
      header: 'AI Confidence', 
      render: (row) => (
        <span style={{ fontWeight: 500, color: row.aiMatchConfidence >= 0.7 ? '#16a34a' : '#d97706' }}>
          {row.aiMatchConfidence ? `${(row.aiMatchConfidence * 100).toFixed(0)}%` : '-'}
        </span>
      ) 
    },
    {
      header: 'Actions',
      render: (row) => (
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          <button
            onClick={() => setSelectedTxn(row)}
            style={{
              background: '#f1f5f9',
              border: 'none',
              color: 'var(--brand-primary)',
              cursor: 'pointer',
              padding: '0.3rem 0.5rem',
              borderRadius: '4px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.75rem',
              fontWeight: 500
            }}
            title="View Reconciliation Details"
          >
            <Eye size={14} /> View
          </button>
          {row.status !== 'matched' && (
            <button
              onClick={(e) => handleReconcileTxn(row._id, e)}
              className="reconcile-action-btn"
              style={{
                background: '#ecfdf5',
                border: '1px solid #10b981',
                color: '#059669',
                cursor: 'pointer',
                padding: '0.3rem 0.6rem',
                borderRadius: '4px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.75rem',
                fontWeight: 600
              }}
              title="Confirm match and reconcile transaction"
            >
              <CheckCircle2 size={13} /> Reconcile
            </button>
          )}
        </div>
      )
    }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Bank Reconciliation</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Reconcile real bank statement feeds to ledger entries automatically using AI.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Button variant="secondary" onClick={() => setIsUploadModalOpen(true)}>
            <Upload size={18} style={{ marginRight: '0.5rem' }} />
            Upload Statement
          </Button>
          <Button onClick={handleSync} disabled={isSyncing}>
            <RefreshCw size={18} style={{ marginRight: '0.5rem', animation: isSyncing ? 'spin 1s linear infinite' : 'none' }} />
            {isSyncing ? 'Syncing Feed...' : 'Sync Bank Feed'}
          </Button>
          {data.length > 0 && (
            <Button variant="secondary" onClick={handleClearTransactions} style={{ color: '#ef4444' }}>
              <Trash2 size={16} style={{ marginRight: '0.35rem' }} />
              Reset Feed
            </Button>
          )}
        </div>
      </header>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {[
            { id: 'all', label: 'All Transactions', count: data.length },
            { id: 'matched', label: 'Matched', count: data.filter(d => d.status === 'matched').length },
            { id: 'needs_review', label: 'Needs Review', count: data.filter(d => d.status === 'needs_review' || d.status === 'exception').length },
            { id: 'unmatched', label: 'Unmatched', count: data.filter(d => d.status === 'unmatched').length }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setFilterTab(tab.id)}
              style={{
                padding: '0.4rem 0.85rem',
                borderRadius: '20px',
                border: '1px solid',
                borderColor: filterTab === tab.id ? 'var(--brand-primary)' : 'var(--border-color)',
                backgroundColor: filterTab === tab.id ? 'var(--brand-primary)' : '#fff',
                color: filterTab === tab.id ? '#fff' : 'var(--text-secondary)',
                fontSize: '0.85rem',
                fontWeight: filterTab === tab.id ? 600 : 400,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span>{tab.label}</span>
              <span style={{ 
                fontSize: '0.75rem', 
                backgroundColor: filterTab === tab.id ? 'rgba(255,255,255,0.25)' : '#f1f5f9',
                padding: '1px 6px',
                borderRadius: '10px'
              }}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
          Real feeds only • No simulated transactions
        </div>
      </div>
      
      {isLoading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading transactions...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : data.length === 0 ? (
        <EmptyState 
          icon={Landmark}
          title="No Bank Transactions"
          description="Your bank feed is empty. Upload your bank statement (CSV/JSON) or connect a bank account to reconcile transactions."
          action={
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
              <Button onClick={() => setIsUploadModalOpen(true)}>
                <Upload size={16} style={{ marginRight: '0.5rem' }} />
                Upload Bank Statement
              </Button>
              <Button variant="secondary" onClick={handleSync}>
                <RefreshCw size={16} style={{ marginRight: '0.5rem' }} />
                Check Bank Feed
              </Button>
            </div>
          }
        />
      ) : (
        <Table columns={columns} data={filteredData} />
      )}

      {/* UPLOAD STATEMENT MODAL */}
      <Modal 
        isOpen={isUploadModalOpen} 
        onClose={() => setIsUploadModalOpen(false)} 
        title="Upload Real Bank Statement"
        maxWidth="550px"
      >
        <form onSubmit={handleUploadStatement} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', margin: 0 }}>
            Upload your official bank statement exported in CSV or JSON format. Transactions will be parsed and immediately matched against your company ledger.
          </p>

          <div style={{ 
            border: '2px dashed var(--border-color)', 
            borderRadius: '8px', 
            padding: '1.5rem', 
            textAlign: 'center',
            backgroundColor: '#f8fafc'
          }}>
            <FileSpreadsheet size={32} color="var(--brand-primary)" style={{ margin: '0 auto 0.5rem' }} />
            <input 
              type="file" 
              accept=".csv,.json,.txt"
              onChange={(e) => setStatementFile(e.target.files[0])}
              style={{ display: 'block', width: '100%', cursor: 'pointer' }}
            />
            {statementFile && (
              <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#16a34a', fontWeight: 500 }}>
                Selected: {statementFile.name} ({(statementFile.size / 1024).toFixed(1)} KB)
              </div>
            )}
          </div>

          <div style={{ backgroundColor: '#f1f5f9', padding: '0.75rem 1rem', borderRadius: '6px', fontSize: '0.8rem', color: '#475569' }}>
            <div style={{ fontWeight: 600, marginBottom: '4px' }}>Expected CSV Columns:</div>
            <div><code>Date, Description, Amount, Type</code> (or <code>Date, Description, Debit, Credit</code>)</div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
            <button
              type="button"
              onClick={handleDownloadSample}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--brand-primary)',
                cursor: 'pointer',
                fontSize: '0.825rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: 0
              }}
            >
              <Download size={14} /> Download Sample Statement (.csv)
            </button>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Button variant="secondary" type="button" onClick={() => setIsUploadModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isUploading || !statementFile}>
                {isUploading ? 'Importing...' : 'Import & Reconcile'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* RECONCILIATION DETAILS MODAL */}
      <Modal
        isOpen={Boolean(selectedTxn)}
        onClose={() => setSelectedTxn(null)}
        title="Transaction Reconciliation Details"
        maxWidth="600px"
      >
        {selectedTxn && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1rem', backgroundColor: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
              <div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Amount & Type</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: selectedTxn.type === 'credit' ? '#16a34a' : '#0f172a' }}>
                  ₹{Number(selectedTxn.amount).toFixed(2)} ({selectedTxn.type.toUpperCase()})
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Reconciliation Status</div>
                {getStatusBadge(selectedTxn.status)}
              </div>
            </div>

            <table style={{ width: '100%', fontSize: '0.85rem', borderCollapse: 'collapse' }}>
              <tbody>
                <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '8px 0', color: '#64748b', width: '35%' }}>Description</td>
                  <td style={{ padding: '8px 0', fontWeight: 600 }}>{selectedTxn.description}</td>
                </tr>
                <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '8px 0', color: '#64748b' }}>Transaction Date</td>
                  <td style={{ padding: '8px 0' }}>{new Date(selectedTxn.date).toLocaleString()}</td>
                </tr>
                <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '8px 0', color: '#64748b' }}>AI Match Confidence</td>
                  <td style={{ padding: '8px 0', fontWeight: 600, color: selectedTxn.aiMatchConfidence >= 0.7 ? '#16a34a' : '#d97706' }}>
                    {selectedTxn.aiMatchConfidence ? `${(selectedTxn.aiMatchConfidence * 100).toFixed(1)}%` : 'Not computed'}
                  </td>
                </tr>
                {selectedTxn.matchedTo?.modelType && (
                  <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '8px 0', color: '#64748b' }}>Matched Ledger Entity</td>
                    <td style={{ padding: '8px 0', fontWeight: 500 }}>
                      <Badge variant="default">{selectedTxn.matchedTo.modelType}</Badge> (ID: {String(selectedTxn.matchedTo.entityId)})
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {selectedTxn.aiMatchExplanation && (
              <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.825rem' }}>
                <div style={{ fontWeight: 600, color: '#334155', marginBottom: '4px' }}>AI Match Reasoning:</div>
                <div style={{ color: '#475569', lineHeight: 1.5 }}>{selectedTxn.aiMatchExplanation}</div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
              <Button variant="secondary" onClick={() => setSelectedTxn(null)}>Close</Button>
              {selectedTxn.status !== 'matched' && (
                <Button onClick={async () => {
                  await handleReconcileTxn(selectedTxn._id);
                  setSelectedTxn(null);
                }}>
                  <CheckCircle2 size={16} style={{ marginRight: '4px' }} /> Reconcile Now
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

    </div>
  );
};
