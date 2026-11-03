import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Upload, 
  Search, 
  Mail, 
  RefreshCw, 
  FileText, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldCheck, 
  Clock, 
  ArrowRight, 
  Copy, 
  Check, 
  X,
  FileSpreadsheet
} from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Table } from '../components/Table/Table';
import { Badge } from '../components/Badge/Badge';
import { Modal } from '../components/Modal/Modal';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { showToast } from '../components/Toast/Toast';
import './Invoices.css';

export const Invoices = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [invoices, setInvoices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSyncingEmail, setIsSyncingEmail] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const fetchInvoices = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/invoices', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        if (res.status === 404) {
          setInvoices([]);
          return;
        }
        throw new Error('Failed to fetch invoices');
      }
      const data = await res.json();
      setInvoices(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      setError('Could not load invoices. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  const handleCopyId = (e, id) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    showToast('info', 'ID Copied', 'Invoice ID copied to clipboard.');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSyncEmail = async () => {
    setIsSyncingEmail(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/inbox/sync-email', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.count > 0) {
        showToast('success', 'Email Intake Synced', `${data.count} new invoice(s) ingested from inbound email feed.`);
      } else {
        showToast('info', 'Email Feed Checked', 'Inbound email intake checked. No new pending attachments in Mailpit.');
      }
      await fetchInvoices();
    } catch (err) {
      showToast('error', 'Email Sync Failed', err.message);
    } finally {
      setIsSyncingEmail(false);
    }
  };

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
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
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
      case 'High':
      case 'Critical': return 'danger';
      default: return 'default';
    }
  };

  const getAiActionClass = (action) => {
    if (!action) return 'default';
    const lower = action.toLowerCase();
    if (lower.includes('approve')) return 'approve';
    if (lower.includes('sign') || lower.includes('review') || lower.includes('verify')) return 'review';
    if (lower.includes('reject')) return 'reject';
    if (lower.includes('escalate')) return 'escalate';
    return 'default';
  };

  // KPI Calculations
  const stats = useMemo(() => {
    const total = invoices.length;
    let spend = 0;
    let approved = 0;
    let pending = 0;
    let highRisk = 0;

    invoices.forEach(inv => {
      spend += Number(inv.rawAmount || 0);
      if (inv.status === 'Approved') approved++;
      if (inv.status === 'Pending Approval' || inv.status === 'Processing') pending++;
      if (inv.risk === 'High' || inv.risk === 'Critical') highRisk++;
    });

    const autoRate = total > 0 ? Math.round(((total - highRisk) / total) * 100) : 100;

    return { total, spend, approved, pending, highRisk, autoRate };
  }, [invoices]);

  // Filtered dataset
  const filteredInvoices = useMemo(() => {
    return invoices.filter(inv => {
      // 1. Status Filter
      if (statusFilter === 'APPROVED' && inv.status !== 'Approved') return false;
      if (statusFilter === 'PENDING' && (inv.status !== 'Pending Approval' && inv.status !== 'Processing')) return false;
      if (statusFilter === 'HIGH_RISK' && inv.risk !== 'High' && inv.risk !== 'Critical') return false;
      if (statusFilter === 'PROCESSING' && inv.status !== 'Processing') return false;
      if (statusFilter === 'REJECTED' && inv.status !== 'Rejected') return false;

      // 2. Search Text
      if (!searchTerm) return true;
      const term = searchTerm.toLowerCase();
      const matchSupplier = inv.supplier && inv.supplier.toLowerCase().includes(term);
      const matchId = inv.id && inv.id.toLowerCase().includes(term);
      const matchInvoiceNum = inv.invoiceNumber && inv.invoiceNumber.toLowerCase().includes(term);
      const matchFeedback = inv.aiFeedback && inv.aiFeedback.toLowerCase().includes(term);
      const matchAction = inv.aiAction && inv.aiAction.toLowerCase().includes(term);

      return matchSupplier || matchId || matchInvoiceNum || matchFeedback || matchAction;
    });
  }, [invoices, statusFilter, searchTerm]);

  // Table Columns Definition with Explicit Widths & Alignments - AI Feedback Prominently Centered
  const columns = [
    { 
      header: 'Invoice ID', 
      width: '115px',
      render: (row) => (
        <span 
          className="invoice-id-chip" 
          onClick={(e) => handleCopyId(e, row.id)}
          title={`Click to copy full ID: ${row.id}`}
        >
          {copiedId === row.id ? (
            <Check size={12} color="#059669" />
          ) : (
            <Copy size={12} color="#64748b" />
          )}
          <span>{row.invoiceNumber || `#${String(row.id).slice(-6).toUpperCase()}`}</span>
        </span>
      )
    },
    { 
      header: 'Supplier & Source', 
      width: '180px',
      render: (row) => (
        <div className="invoice-supplier-cell">
          <span className="invoice-supplier-name" title={row.supplier}>{row.supplier}</span>
          <div className="invoice-supplier-meta">
            {row.source === 'email' ? (
              <span className="emailed-badge" title={`Ingested via email: ${row.senderEmail || 'inbound feed'}`}>
                <Mail size={11} /> Emailed
              </span>
            ) : (
              <span style={{ color: '#94a3b8' }}>Direct Upload</span>
            )}
            {row.confidence && (
              <span style={{ color: '#64748b' }}>• {row.confidence}% OCR</span>
            )}
          </div>
        </div>
      )
    },
    { 
      header: 'Amount', 
      width: '115px', 
      align: 'right',
      render: (row) => (
        <div style={{ textAlign: 'right' }}>
          <span className="amount-tabular">{row.amount}</span>
        </div>
      )
    },
    { 
      header: 'Status', 
      width: '115px', 
      align: 'center',
      render: (row) => (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Badge variant={getStatusVariant(row.status)}>{row.status}</Badge>
        </div>
      )
    },
    { 
      header: 'Risk Score', 
      width: '95px', 
      align: 'center',
      render: (row) => (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Badge variant={getRiskVariant(row.risk)}>{row.risk}</Badge>
        </div>
      )
    },
    { 
      header: 'AI Feedback & Audit Summary', 
      minWidth: '290px',
      render: (row) => {
        const rawFeedback = row.aiFeedback || row.explanation || 'Verification in progress...';
        const cleanFeedback = rawFeedback
          .replace(/#+\s+[^\n]*\n+/g, '')
          .replace(/[-*]+\s+/g, '')
          .replace(/[*_`|]/g, '')
          .trim();

        return (
          <div className="ai-feedback-cell" title={rawFeedback}>
            <div className="ai-feedback-action-row">
              <span className={`ai-action-pill ${getAiActionClass(row.aiAction)}`}>
                <Sparkles size={11} />
                {row.aiAction || 'Verify'}
              </span>
              {row.findingsCount > 0 && (
                <span className="ai-findings-indicator">
                  {row.findingsCount} Flag{row.findingsCount > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <div className="ai-feedback-text">
              {cleanFeedback}
            </div>
          </div>
        );
      }
    },
    { 
      header: 'Date', 
      width: '95px',
      align: 'center',
      render: (row) => (
        <div style={{ textAlign: 'center', color: '#475569', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
          {row.date}
        </div>
      )
    },
    {
      header: 'Action',
      width: '85px',
      align: 'center',
      render: (row) => (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <button 
            type="button" 
            className="row-review-action-btn"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/invoices/${row.id}`);
            }}
          >
            Review <ArrowRight size={13} />
          </button>
        </div>
      )
    }
  ];

  return (
    <div className="invoices-page">
      {/* 1. Header with Clear Alignment */}
      <header className="page-header">
        <div className="page-header-left">
          <h1 className="page-title">Accounts Payable Invoices</h1>
          <p className="page-subtitle">Autonomous OCR extraction, multi-dimensional risk audit, and ERP reconciliation</p>
        </div>
        <div className="header-actions">
          <Button variant="secondary" onClick={handleSyncEmail} disabled={isSyncingEmail}>
            <RefreshCw size={16} style={{ marginRight: '0.4rem', animation: isSyncingEmail ? 'spin 1s linear infinite' : 'none' }} />
            {isSyncingEmail ? 'Checking Email...' : 'Sync Inbound Email'}
          </Button>
          <Button onClick={() => setIsUploadOpen(true)}>
            <Upload size={18} style={{ marginRight: '0.5rem' }} />
            Upload Invoice
          </Button>
        </div>
      </header>

      {/* 2. AI Invoicing Cockpit Banner */}
      <div className="invoices-kpi-banner">
        <div className="invoices-kpi-card">
          <div className="invoices-kpi-icon blue">
            <FileSpreadsheet size={22} />
          </div>
          <div className="invoices-kpi-body">
            <span className="invoices-kpi-label">Total Invoices</span>
            <span className="invoices-kpi-value">{stats.total}</span>
            <span className="invoices-kpi-sub">
              ₹{stats.spend.toLocaleString('en-IN', { maximumFractionDigits: 0 })} Gross Volume
            </span>
          </div>
        </div>

        <div className="invoices-kpi-card">
          <div className="invoices-kpi-icon green">
            <ShieldCheck size={22} />
          </div>
          <div className="invoices-kpi-body">
            <span className="invoices-kpi-label">AI Autonomous Rate</span>
            <span className="invoices-kpi-value">{stats.autoRate}%</span>
            <span className="invoices-kpi-sub">{stats.approved} Auto-Approved</span>
          </div>
        </div>

        <div className="invoices-kpi-card">
          <div className="invoices-kpi-icon amber">
            <Clock size={22} />
          </div>
          <div className="invoices-kpi-body">
            <span className="invoices-kpi-label">Pending Sign-off</span>
            <span className="invoices-kpi-value">{stats.pending}</span>
            <span className="invoices-kpi-sub">Awaiting Human Sign-off</span>
          </div>
        </div>

        <div className="invoices-kpi-card">
          <div className="invoices-kpi-icon red">
            <AlertTriangle size={22} />
          </div>
          <div className="invoices-kpi-body">
            <span className="invoices-kpi-label">Risk Sentinel Flags</span>
            <span className="invoices-kpi-value">{stats.highRisk}</span>
            <span className="invoices-kpi-sub">Compliance / Anomaly Alerts</span>
          </div>
        </div>
      </div>

      {/* 3. Balanced Toolbar Controls (Filter Icon Removed) */}
      <div className="invoices-toolbar">
        {/* Status Tab Pills */}
        <div className="status-tabs-container">
          <button 
            type="button" 
            className={`status-tab-btn ${statusFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => setStatusFilter('ALL')}
          >
            All <span className="tab-badge">{stats.total}</span>
          </button>
          <button 
            type="button" 
            className={`status-tab-btn ${statusFilter === 'PENDING' ? 'active' : ''}`}
            onClick={() => setStatusFilter('PENDING')}
          >
            Pending <span className="tab-badge">{stats.pending}</span>
          </button>
          <button 
            type="button" 
            className={`status-tab-btn ${statusFilter === 'APPROVED' ? 'active' : ''}`}
            onClick={() => setStatusFilter('APPROVED')}
          >
            Approved <span className="tab-badge">{stats.approved}</span>
          </button>
          <button 
            type="button" 
            className={`status-tab-btn ${statusFilter === 'HIGH_RISK' ? 'active' : ''}`}
            onClick={() => setStatusFilter('HIGH_RISK')}
          >
            High Risk <span className="tab-badge">{stats.highRisk}</span>
          </button>
          {invoices.some(i => i.status === 'Processing') && (
            <button 
              type="button" 
              className={`status-tab-btn ${statusFilter === 'PROCESSING' ? 'active' : ''}`}
              onClick={() => setStatusFilter('PROCESSING')}
            >
              Processing <span className="tab-badge">{invoices.filter(i => i.status === 'Processing').length}</span>
            </button>
          )}
          {invoices.some(i => i.status === 'Rejected') && (
            <button 
              type="button" 
              className={`status-tab-btn ${statusFilter === 'REJECTED' ? 'active' : ''}`}
              onClick={() => setStatusFilter('REJECTED')}
            >
              Rejected <span className="tab-badge">{invoices.filter(i => i.status === 'Rejected').length}</span>
            </button>
          )}
        </div>

        {/* Clean Aligned Search Box */}
        <div className="invoices-search-aligned">
          <Search size={16} className="invoices-search-icon" />
          <input 
            type="text" 
            placeholder="Search by supplier, ID, invoice # or AI feedback..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="invoices-search-input"
          />
          {searchTerm && (
            <button 
              type="button" 
              className="invoices-search-clear"
              onClick={() => setSearchTerm('')}
              title="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* 4. Table Data Content */}
      <div className="invoices-content">
        {isLoading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <RefreshCw size={24} style={{ animation: 'spin 1s linear infinite', marginBottom: '0.5rem', color: 'var(--brand-primary)' }} />
            <div>Loading verified corporate invoices...</div>
          </div>
        ) : error ? (
          <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
            {error}
          </div>
        ) : invoices.length === 0 ? (
          <EmptyState 
            icon={FileText}
            title="No Invoices Found"
            description="You don't have any invoices yet. Upload an invoice or sync inbound emails to get started."
            action={
              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                <Button onClick={() => setIsUploadOpen(true)}>Upload Invoice Now</Button>
                <Button variant="secondary" onClick={handleSyncEmail}>Sync Inbound Email</Button>
              </div>
            }
          />
        ) : filteredInvoices.length === 0 ? (
          <div style={{ 
            backgroundColor: '#ffffff', 
            borderRadius: '10px', 
            border: '1px solid var(--border-color)', 
            padding: '3rem', 
            textAlign: 'center' 
          }}>
            <Search size={28} style={{ color: '#94a3b8', marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '0.25rem' }}>
              No matching invoices found
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
              No invoices match the selected filter &quot;{statusFilter}&quot;{searchTerm ? ` and query "${searchTerm}"` : ''}.
            </p>
            <Button variant="secondary" onClick={() => { setStatusFilter('ALL'); setSearchTerm(''); }}>
              Reset Filters
            </Button>
          </div>
        ) : (
          <Table 
            columns={columns} 
            data={filteredInvoices} 
            onRowClick={(row) => navigate(`/invoices/${row.id}`)}
          />
        )}
      </div>

      {/* 5. Upload Invoice Modal */}
      <Modal isOpen={isUploadOpen} onClose={closeUploadModal} title="Upload Invoice for AI Audit">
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
                <p className="upload-hint">Ready for OCR and Qwen DeepAudit processing</p>
              </div>
            ) : (
              <>
                <p className="upload-text"><strong>Click to upload</strong> or drag and drop</p>
                <p className="upload-hint">PDF, PNG, or JPG (max. 15MB)</p>
              </>
            )}
          </label>
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1.5rem' }}>
          <Button variant="secondary" onClick={closeUploadModal} disabled={isUploading}>Cancel</Button>
          <Button disabled={!file || isUploading} onClick={handleUpload}>
            {isUploading ? 'Uploading & Auditing...' : 'Process Invoice'}
          </Button>
        </div>
      </Modal>
    </div>
  );
};
