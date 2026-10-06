import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, Search, Filter } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Table } from '../components/Table/Table';
import { Badge } from '../components/Badge/Badge';
import { Modal } from '../components/Modal/Modal';
import './Invoices.css';

import { EmptyState } from '../components/EmptyState/EmptyState';
import { FileText } from 'lucide-react';
import { showToast } from '../components/Toast/Toast';

export const Invoices = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [invoices, setInvoices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);

  const fetchInvoices = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/invoices', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        if (res.status === 404) {
          // Route doesn't exist yet, default to empty array
          setInvoices([]);
          return;
        }
        throw new Error('Failed to fetch invoices');
      }
      const data = await res.json();
      setInvoices(data);
    } catch (err) {
      console.error(err);
      setError('Could not load invoices. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  React.useEffect(() => {
    fetchInvoices();
  }, []);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const closeUploadModal = () => {
    setIsUploadOpen(false);
    setFile(null);
  };

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/invoices', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      
      if (!res.ok) throw new Error('Upload failed');
      
      
      closeUploadModal();
      showToast('success', 'Invoice Uploaded', `${file.name} is being processed by AI.`);
      fetchInvoices();
    } catch (err) {
      console.error(err);
      showToast('error', 'Upload Failed', 'There was a problem uploading the invoice.');
    } finally {
      setIsUploading(false);
    }
  };

  const getStatusVariant = (status) => {
    switch(status) {
      case 'Approved': return 'success';
      case 'Pending Approval': return 'warning';
      case 'Rejected': return 'danger';
      case 'Processing': return 'processing';
      default: return 'default';
    }
  };

  const getRiskVariant = (risk) => {
    switch(risk) {
      case 'Low': return 'success';
      case 'Medium': return 'warning';
      case 'High': return 'danger';
      default: return 'default';
    }
  };

  const columns = [
    { header: 'Invoice ID', accessor: 'id' },
    { header: 'Supplier', accessor: 'supplier' },
    { header: 'Date', accessor: 'date' },
    { header: 'Amount', accessor: 'amount' },
    { 
      header: 'Status', 
      render: (row) => <Badge variant={getStatusVariant(row.status)}>{row.status}</Badge> 
    },
    { 
      header: 'Risk Score', 
      render: (row) => <Badge variant={getRiskVariant(row.risk)}>{row.risk}</Badge> 
    },
  ];

  const filteredInvoices = invoices.filter(inv => 
    (inv.supplier && inv.supplier.toLowerCase().includes(searchTerm.toLowerCase())) || 
    (inv.id && inv.id.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="invoices-page">
      <header className="page-header">
        <div>
          <h1 className="page-title">Invoices</h1>
          <p className="page-subtitle">Manage and review your accounts payable</p>
        </div>
        <Button onClick={() => setIsUploadOpen(true)}>
          <Upload size={18} style={{ marginRight: '0.5rem' }} />
          Upload Invoice
        </Button>
      </header>

      <div className="table-controls">
        <div className="search-box">
          <Search size={18} className="search-icon" />
          <input 
            type="text" 
            placeholder="Search by supplier or ID..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>
        <Button variant="secondary" className="filter-btn">
          <Filter size={18} style={{ marginRight: '0.5rem' }} />
          Filters
        </Button>
      </div>

      <div className="invoices-content">
        {isLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading invoices...</div>
        ) : error ? (
          <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
            {error}
          </div>
        ) : invoices.length === 0 ? (
          <EmptyState 
            icon={FileText}
            title="No Invoices Found"
            description="You don't have any invoices yet. Upload your first invoice to get started."
            action={<Button onClick={() => setIsUploadOpen(true)}>Upload Invoice Now</Button>}
          />
        ) : (
          <Table 
            columns={columns} 
            data={filteredInvoices} 
            onRowClick={(row) => navigate(`/invoices/${row.id}`)}
          />
        )}
      </div>

      <Modal isOpen={isUploadOpen} onClose={closeUploadModal} title="Upload Invoice">
        <div 
          className={`upload-zone ${dragActive ? 'drag-active' : ''}`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          <input 
            type="file" 
            id="invoice-upload" 
            className="upload-input" 
            accept=".pdf,.png,.jpg,.jpeg"
            onChange={handleChange}
          />
          <label htmlFor="invoice-upload" className="upload-label">
            <div className="upload-icon-container">
              <Upload size={32} color="var(--brand-primary)" />
            </div>
            {file ? (
              <div className="upload-success">
                <p className="upload-text"><strong>{file.name}</strong> selected</p>
                <p className="upload-hint">Ready for AI processing</p>
              </div>
            ) : (
              <>
                <p className="upload-text"><strong>Click to upload</strong> or drag and drop</p>
                <p className="upload-hint">PDF, PNG, or JPG (max. 10MB)</p>
              </>
            )}
          </label>
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1.5rem' }}>
          <Button variant="secondary" onClick={closeUploadModal} disabled={isUploading}>Cancel</Button>
          <Button disabled={!file || isUploading} onClick={handleUpload}>
            {isUploading ? 'Uploading...' : 'Process Invoice'}
          </Button>
        </div>
      </Modal>
    </div>
  );
};
