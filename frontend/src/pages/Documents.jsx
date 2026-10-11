import React, { useState, useEffect } from 'react';
import { Files, Upload, Trash2, Archive, FileText, CheckCircle2, Download } from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Button } from '../components/Button/Button';
import { Badge } from '../components/Badge/Badge';
import { Modal } from '../components/Modal/Modal';
import { Input } from '../components/Input/Input';
import { showToast } from '../components/Toast/Toast';

export const Documents = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Upload Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState('pdf');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/documents', {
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

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!docName.trim()) return;
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/documents', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ name: docName, type: docType, size: '2.1 MB' })
      });
      if (!res.ok) throw new Error('Failed to upload document');
      showToast('success', 'Document Stored', `${docName} saved to corporate repository.`);
      setIsModalOpen(false);
      setDocName('');
      fetchData();
    } catch (err) {
      showToast('error', 'Error', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleArchive = async (doc) => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch(`http://localhost:8000/api/documents/${doc.id}/archive`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to update archive status');
      showToast('success', 'Status Updated', `Document ${doc.archived ? 'restored' : 'archived'}`);
      fetchData();
    } catch (err) {
      showToast('error', 'Error', err.message);
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Permanently remove ${doc.name}?`)) return;
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch(`http://localhost:8000/api/documents/${doc.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to delete document');
      showToast('success', 'Document Deleted');
      fetchData();
    } catch (err) {
      showToast('error', 'Error', err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Document Repository</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Central corporate repository for audit reports, vendor contracts, and invoices.</p>
        </div>
        <Button onClick={() => setIsModalOpen(true)}>
          <Upload size={18} style={{ marginRight: '0.5rem' }} />
          Upload Document
        </Button>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading documents...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : data.length === 0 ? (
        <EmptyState 
          icon={Files}
          title="No Documents Found"
          description="Upload your company contracts, agreements, and receipts to secure your audit trail."
          action={<Button onClick={() => setIsModalOpen(true)}>Upload Document</Button>}
        />
      ) : (
        <div className="card" style={{ overflowX: 'auto', backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <table className="table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #eee' }}>
                <th style={{ padding: '12px 16px' }}>Document Name</th>
                <th style={{ padding: '12px 16px' }}>Type & Size</th>
                <th style={{ padding: '12px 16px' }}>Uploaded By</th>
                <th style={{ padding: '12px 16px' }}>Date</th>
                <th style={{ padding: '12px 16px' }}>Status</th>
                <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.map(doc => (
                <tr key={doc.id} style={{ borderBottom: '1px solid #f9f9f9', opacity: doc.archived ? 0.6 : 1 }}>
                  <td style={{ padding: '12px 16px', fontWeight: 500 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ padding: '0.5rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', color: 'var(--brand-primary)' }}>
                        <FileText size={18} />
                      </div>
                      <div>
                        <div>{doc.name}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <Badge variant="default">{doc.type?.toUpperCase()}</Badge> • {doc.size}
                  </td>
                  <td style={{ padding: '12px 16px' }}>{doc.uploadedBy}</td>
                  <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>
                    {new Date(doc.date).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <Badge variant={doc.archived ? 'warning' : 'success'}>
                      {doc.archived ? 'ARCHIVED' : 'ACTIVE'}
                    </Badge>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                      <button 
                        onClick={() => handleToggleArchive(doc)}
                        style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '0.25rem' }}
                        title={doc.archived ? 'Restore' : 'Archive'}
                      >
                        <Archive size={16} />
                      </button>
                      <button 
                        onClick={() => handleDelete(doc)}
                        style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.25rem' }}
                        title="Delete"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Upload Document Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Upload Financial Document">
        <form onSubmit={handleUpload} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Input 
            label="Document Name" 
            required 
            value={docName} 
            onChange={e => setDocName(e.target.value)} 
            placeholder="e.g. Master_Services_Agreement_2026.pdf" 
          />
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.35rem' }}>Document Type</label>
            <select 
              value={docType} 
              onChange={e => setDocType(e.target.value)}
              style={{ width: '100%', padding: '0.625rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}
            >
              <option value="pdf">PDF Document</option>
              <option value="docx">Word Document (.docx)</option>
              <option value="xlsx">Excel Spreadsheet (.xlsx)</option>
              <option value="csv">CSV Data File</option>
            </select>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Uploading...' : 'Save to Repository'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
