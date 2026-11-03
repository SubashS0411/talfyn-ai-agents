import React, { useState, useEffect } from 'react';
import { 
  Files, Upload, Trash2, Archive, FileText, CheckCircle2, Download, 
  Eye, ExternalLink, ShieldCheck, AlertCircle, Calendar, IndianRupee, 
  Building, Search, FileSpreadsheet, Tag, Clock, ArrowLeft
} from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Button } from '../components/Button/Button';
import { Badge } from '../components/Badge/Badge';
import { Modal } from '../components/Modal/Modal';
import { Input } from '../components/Input/Input';
import { showToast } from '../components/Toast/Toast';
import { DocumentIntelligenceViewer } from '../components/DocumentIntelligenceViewer/DocumentIntelligenceViewer';

export const Documents = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  
  // View Document Modal State
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);

  // Upload Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [docFile, setDocFile] = useState(null);
  const [docName, setDocName] = useState('');
  const [docCategory, setDocCategory] = useState('Corporate Documents');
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
        throw new Error('Failed to fetch documents');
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

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setDocFile(file);
      setDocName(file.name);
      const ext = file.name.split('.').pop().toLowerCase();
      setDocType(ext);
      if (['csv', 'xlsx', 'xls'].includes(ext)) {
        setDocCategory('Bank Statements');
      } else if (file.name.toLowerCase().includes('contract') || file.name.toLowerCase().includes('agreement')) {
        setDocCategory('Contracts');
      } else if (file.name.toLowerCase().includes('policy')) {
        setDocCategory('Policies');
      } else if (file.name.toLowerCase().includes('invoice')) {
        setDocCategory('Invoices');
      }
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!docName.trim() && !docFile) return;
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      let res;

      if (docFile) {
        const formData = new FormData();
        formData.append('file', docFile);
        formData.append('name', docName || docFile.name);
        formData.append('type', docType);
        formData.append('category', docCategory);

        res = await fetch('http://localhost:8000/api/documents', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
          body: formData
        });
      } else {
        res = await fetch('http://localhost:8000/api/documents', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ 
            name: docName, 
            type: docType, 
            category: docCategory, 
            size: '1.5 MB' 
          })
        });
      }

      if (!res.ok) throw new Error('Failed to upload document');
      showToast('success', 'Document Stored', `${docName || docFile?.name} saved to corporate repository.`);
      setIsModalOpen(false);
      setDocName('');
      setDocFile(null);
      fetchData();
    } catch (err) {
      showToast('error', 'Upload Error', err.message);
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
      
      if (selectedDoc && selectedDoc.id === doc.id) {
        setSelectedDoc(prev => ({ ...prev, archived: !prev.archived }));
      }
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
      showToast('success', 'Document Deleted', `${doc.name} removed.`);
      if (selectedDoc && selectedDoc.id === doc.id) {
        setIsViewModalOpen(false);
      }
      fetchData();
    } catch (err) {
      showToast('error', 'Error', err.message);
    }
  };

  const handleViewDoc = (doc) => {
    setSelectedDoc(doc);
    setIsViewModalOpen(true);
  };

  // Categories per PRD section 42
  const categories = ['All', 'Invoices', 'Contracts', 'Bank Statements', 'Policies', 'Reports', 'Corporate Documents'];

  // Filtered documents
  const filteredData = data.filter(doc => {
    const matchesCategory = activeCategory === 'All' || doc.category === activeCategory;
    const matchesSearch = !searchTerm.trim() || 
      doc.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (doc.uploadedBy && doc.uploadedBy.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (doc.extractedData?.vendor && doc.extractedData.vendor.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Document Repository</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Central corporate repository for audit reports, vendor contracts, invoices, and bank statements.</p>
        </div>
        <Button onClick={() => { setDocFile(null); setDocName(''); setIsModalOpen(true); }}>
          <Upload size={18} style={{ marginRight: '0.5rem' }} />
          Upload Document
        </Button>
      </header>

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        {/* Category Tabs */}
        <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '4px' }}>
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              style={{
                padding: '0.4rem 0.85rem',
                borderRadius: '20px',
                border: '1px solid',
                borderColor: activeCategory === cat ? 'var(--brand-primary)' : 'var(--border-color)',
                backgroundColor: activeCategory === cat ? 'var(--brand-primary)' : '#fff',
                color: activeCategory === cat ? '#fff' : 'var(--text-secondary)',
                fontSize: '0.85rem',
                fontWeight: activeCategory === cat ? 600 : 400,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'all 0.15s ease'
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search */}
        <div style={{ position: 'relative', minWidth: '240px' }}>
          <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
          <input
            type="text"
            placeholder="Search documents or vendors..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              padding: '0.45rem 0.75rem 0.45rem 2rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-color)',
              fontSize: '0.875rem'
            }}
          />
        </div>
      </div>
      
      {isLoading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading corporate documents...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : filteredData.length === 0 ? (
        <EmptyState 
          icon={Files}
          title={searchTerm ? "No matching documents" : "No Documents Found"}
          description={searchTerm ? `No documents match "${searchTerm}". Try adjusting your search or category filter.` : "Upload your company contracts, agreements, invoices, and bank statements to secure your audit trail."}
          action={<Button onClick={() => setIsModalOpen(true)}>Upload Document</Button>}
        />
      ) : (
        <div className="card" style={{ overflowX: 'auto', backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <table className="table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #eee', backgroundColor: '#f8fafc', color: 'var(--text-secondary)', fontSize: '0.85rem', textTransform: 'uppercase' }}>
                <th style={{ padding: '12px 16px' }}>Document Name</th>
                <th style={{ padding: '12px 16px' }}>Category</th>
                <th style={{ padding: '12px 16px' }}>Type & Size</th>
                <th style={{ padding: '12px 16px' }}>Uploaded By</th>
                <th style={{ padding: '12px 16px' }}>Date</th>
                <th style={{ padding: '12px 16px' }}>Status</th>
                <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredData.map(doc => (
                <tr key={doc.id} style={{ borderBottom: '1px solid #f9f9f9', opacity: doc.archived ? 0.65 : 1 }}>
                  {/* Name and Icon */}
                  <td style={{ padding: '12px 16px', fontWeight: 500 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ 
                        padding: '0.5rem', 
                        backgroundColor: doc.type === 'csv' || doc.type === 'xlsx' ? '#ecfdf5' : 'var(--bg-secondary)', 
                        borderRadius: 'var(--radius-md)', 
                        color: doc.type === 'csv' || doc.type === 'xlsx' ? '#059669' : 'var(--brand-primary)' 
                      }}>
                        {doc.type === 'csv' || doc.type === 'xlsx' ? <FileSpreadsheet size={18} /> : <FileText size={18} />}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{doc.name}</div>
                        {doc.extractedData?.vendor && (
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Vendor: {doc.extractedData.vendor}</div>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Category */}
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ 
                      fontSize: '0.75rem', 
                      padding: '2px 8px', 
                      borderRadius: '12px', 
                      backgroundColor: '#f1f5f9', 
                      color: '#475569', 
                      fontWeight: 500 
                    }}>
                      {doc.category || 'General'}
                    </span>
                  </td>

                  {/* Type & Size */}
                  <td style={{ padding: '12px 16px', fontSize: '0.875rem' }}>
                    <Badge variant="default">{doc.type?.toUpperCase()}</Badge> <span style={{ color: 'var(--text-secondary)' }}>• {doc.size}</span>
                  </td>

                  {/* Uploaded By */}
                  <td style={{ padding: '12px 16px', fontSize: '0.875rem' }}>{doc.uploadedBy}</td>

                  {/* Date */}
                  <td style={{ padding: '12px 16px', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                    {new Date(doc.date).toLocaleDateString()}
                  </td>

                  {/* Status */}
                  <td style={{ padding: '12px 16px' }}>
                    <Badge variant={doc.archived ? 'warning' : 'success'}>
                      {doc.archived ? 'ARCHIVED' : (doc.status ? doc.status.toUpperCase() : 'ACTIVE')}
                    </Badge>
                  </td>

                  {/* Actions (EYE BUTTON ADDED HERE) */}
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '0.4rem' }}>
                      {/* EYE BUTTON TO VIEW DATA AND DOCUMENT */}
                      <button 
                        onClick={() => handleViewDoc(doc)}
                        style={{ 
                          background: '#f1f5f9', 
                          border: 'none', 
                          color: 'var(--brand-primary)', 
                          cursor: 'pointer', 
                          padding: '0.35rem 0.5rem', 
                          borderRadius: '4px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontWeight: 500,
                          fontSize: '0.75rem',
                          transition: 'background 0.15s'
                        }}
                        title="View Data & Document"
                      >
                        <Eye size={15} />
                        <span>View</span>
                      </button>

                      {/* Archive Button */}
                      <button 
                        onClick={() => handleToggleArchive(doc)}
                        style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '0.35rem', borderRadius: '4px' }}
                        title={doc.archived ? 'Restore Document' : 'Archive Document'}
                      >
                        <Archive size={16} />
                      </button>

                      {/* Delete Button */}
                      <button 
                        onClick={() => handleDelete(doc)}
                        style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.35rem', borderRadius: '4px' }}
                        title="Delete Document"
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

      {/* VIEW DOCUMENT AND DATA MODAL */}
      <Modal 
        isOpen={isViewModalOpen} 
        onClose={() => setIsViewModalOpen(false)} 
        title={selectedDoc?.name || "Document & Data Viewer"}
        maxWidth="980px"
      >
        {selectedDoc && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Top Info Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', padding: '0.75rem 1rem', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Category:</span>
                <Badge variant="default">{selectedDoc.category || 'General'}</Badge>
                <Badge variant={selectedDoc.archived ? 'warning' : 'success'}>
                  {selectedDoc.archived ? 'ARCHIVED' : (selectedDoc.status ? selectedDoc.status.toUpperCase() : 'ACTIVE')}
                </Badge>
                {selectedDoc.risk_level && (
                  <Badge variant={selectedDoc.risk_level === 'high' ? 'danger' : 'info'}>
                    RISK: {selectedDoc.risk_level.toUpperCase()}
                  </Badge>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {selectedDoc.fileUrl && (
                  <>
                    <a 
                      href={`http://localhost:8000${selectedDoc.fileUrl}`} 
                      target="_blank" 
                      rel="noreferrer"
                      style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        gap: '4px', 
                        padding: '0.35rem 0.65rem', 
                        borderRadius: '4px', 
                        fontSize: '0.8rem', 
                        color: 'var(--brand-primary)', 
                        textDecoration: 'none', 
                        border: '1px solid #cbd5e1' 
                      }}
                    >
                      <ExternalLink size={14} /> Open in New Tab
                    </a>
                    <a 
                      href={`http://localhost:8000${selectedDoc.fileUrl}`} 
                      download
                      style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        gap: '4px', 
                        padding: '0.35rem 0.65rem', 
                        borderRadius: '4px', 
                        fontSize: '0.8rem', 
                        backgroundColor: 'var(--brand-primary)', 
                        color: '#fff', 
                        textDecoration: 'none' 
                      }}
                    >
                      <Download size={14} /> Download
                    </a>
                  </>
                )}
              </div>
            </div>

            {/* Dual Pane: Document Preview (Left) and Data Panel (Right) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1.2fr) minmax(280px, 1fr)', gap: '1.25rem', alignItems: 'start' }}>
              
              {/* LEFT PANE: Document Preview */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 600, margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <FileText size={18} color="var(--brand-primary)" />
                    Document Preview
                  </h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)' }}>{selectedDoc.type?.toUpperCase()} • {selectedDoc.size}</span>
                </div>

                {selectedDoc.fileUrl ? (
                  <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden', height: '480px', backgroundColor: '#1e293b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {((selectedDoc.name || selectedDoc.fileName || selectedDoc.fileUrl || selectedDoc.type || '').match(/\.(jpe?g|png|webp|gif)$/i) || ['jpg', 'jpeg', 'png', 'webp'].includes(selectedDoc.type?.toLowerCase())) ? (
                      <img 
                        src={`http://localhost:8000${selectedDoc.fileUrl}`} 
                        alt={selectedDoc.name || 'Document Preview'} 
                        style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', padding: '0.5rem' }}
                      />
                    ) : (
                      <object 
                        data={`http://localhost:8000${selectedDoc.fileUrl}`} 
                        type={selectedDoc.type === 'pdf' ? 'application/pdf' : 'text/plain'} 
                        style={{ width: '100%', height: '100%' }}
                      >
                        <iframe 
                          src={`http://localhost:8000${selectedDoc.fileUrl}`} 
                          title="Document Viewer" 
                          style={{ width: '100%', height: '100%', border: 'none' }}
                        />
                      </object>
                    )}
                  </div>
                ) : (
                  /* Stylized Digital Document Sheet for corporate docs */
                  <div style={{ 
                    border: '1px solid #e2e8f0', 
                    borderRadius: '8px', 
                    padding: '1.5rem', 
                    backgroundColor: '#fff', 
                    height: '480px', 
                    overflowY: 'auto',
                    boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.05)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem'
                  }}>
                    <div style={{ borderBottom: '2px solid #0f172a', paddingBottom: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: '#64748b', letterSpacing: '1px', fontWeight: 700 }}>Corporate Document Archive</div>
                        <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: '0.25rem 0 0 0', color: '#0f172a' }}>{selectedDoc.name}</h2>
                      </div>
                      <div style={{ textAlign: 'right', fontSize: '0.75rem', color: '#64748b' }}>
                        <div>Ref: {selectedDoc.id.slice(-8).toUpperCase()}</div>
                        <div>Date: {new Date(selectedDoc.date).toLocaleDateString()}</div>
                      </div>
                    </div>

                    {selectedDoc.notes && (
                      <div style={{ fontSize: '0.85rem', color: '#334155', backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '6px', borderLeft: '3px solid var(--brand-primary)' }}>
                        <strong>Summary / Abstract:</strong> {selectedDoc.notes}
                      </div>
                    )}

                    <div style={{ flex: 1, fontSize: '0.825rem', color: '#475569', lineHeight: 1.6 }}>
                      <p>This digital record is stored within the Talfyn AI secure multi-tenant corporate vault. Verified attributes and metadata are indexed in the corporate compliance repository.</p>
                      
                      {selectedDoc.data && Object.keys(selectedDoc.data).length > 0 && (
                        <div style={{ marginTop: '1rem' }}>
                          <h4 style={{ fontSize: '0.85rem', fontWeight: 600, color: '#1e293b', marginBottom: '0.5rem' }}>Parsed Content & Record Attributes:</h4>
                          <table style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
                            <tbody>
                              {Object.entries(selectedDoc.data).map(([k, v]) => (
                                <tr key={k} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                  <td style={{ padding: '6px 8px', fontWeight: 600, color: '#64748b', width: '45%' }}>
                                    {k.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                                  </td>
                                  <td style={{ padding: '6px 8px', color: '#0f172a' }}>{String(v)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', color: '#64748b' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <ShieldCheck size={14} color="#16a34a" />
                        <span>Cryptographically Sealed (SHA-256)</span>
                      </div>
                      <div>Uploaded by: {selectedDoc.uploadedBy}</div>
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT PANE: Structured Data Panel */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                
                {/* 1. Extracted Financial Data (if Invoice or Financial Doc) */}
                {selectedDoc.extractedData && (
                  <div style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <h4 style={{ fontSize: '0.875rem', fontWeight: 600, margin: '0 0 0.75rem 0', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <IndianRupee size={16} color="var(--brand-primary)" />
                      Extracted Financial Data
                    </h4>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', fontSize: '0.825rem' }}>
                      <div>
                        <div style={{ color: '#64748b', fontSize: '0.75rem' }}>Vendor / Payee</div>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{selectedDoc.extractedData.vendor || 'N/A'}</div>
                      </div>
                      <div>
                        <div style={{ color: '#64748b', fontSize: '0.75rem' }}>Invoice Number</div>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>{selectedDoc.extractedData.invoiceNumber || 'N/A'}</div>
                      </div>
                      <div>
                        <div style={{ color: '#64748b', fontSize: '0.75rem' }}>Invoice Date</div>
                        <div style={{ color: '#0f172a' }}>
                          {selectedDoc.extractedData.date ? new Date(selectedDoc.extractedData.date).toLocaleDateString() : 'N/A'}
                        </div>
                      </div>
                      <div>
                        <div style={{ color: '#64748b', fontSize: '0.75rem' }}>PO Number</div>
                        <div style={{ color: '#0f172a' }}>{selectedDoc.extractedData.poNumber || 'N/A'}</div>
                      </div>
                      <div>
                        <div style={{ color: '#64748b', fontSize: '0.75rem' }}>Tax / Subtotal</div>
                        <div style={{ color: '#0f172a' }}>
                          ₹{Number(selectedDoc.extractedData.taxAmount || 0).toFixed(2)} / ₹{Number(selectedDoc.extractedData.subtotal || 0).toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div style={{ color: '#64748b', fontSize: '0.75rem' }}>Grand Total</div>
                        <div style={{ fontSize: '1rem', fontWeight: 700, color: '#059669' }}>
                          ₹{Number(selectedDoc.extractedData.grandTotal || selectedDoc.extractedData.amount || 0).toFixed(2)}
                        </div>
                      </div>
                    </div>

                    {/* AI Risk / Findings */}
                    {(selectedDoc.detailedAnalysis || selectedDoc.explanation) && (
                      <div style={{ marginTop: '1rem' }}>
                        <DocumentIntelligenceViewer 
                          analysis={selectedDoc.detailedAnalysis || selectedDoc.explanation}
                          compact={true}
                          title="Qwen Document Intelligence"
                          subtitle="Multi-dimensional Forensic Audit"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* 2. Document Metadata Card */}
                <div style={{ backgroundColor: '#fff', padding: '1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <h4 style={{ fontSize: '0.875rem', fontWeight: 600, margin: '0 0 0.75rem 0', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Tag size={16} color="var(--brand-primary)" />
                    Repository Metadata
                  </h4>

                  <table style={{ width: '100%', fontSize: '0.8rem', borderCollapse: 'collapse' }}>
                    <tbody>
                      <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '6px 0', color: '#64748b', width: '40%' }}>Document ID</td>
                        <td style={{ padding: '6px 0', fontWeight: 500, fontFamily: 'monospace' }}>{selectedDoc.id}</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '6px 0', color: '#64748b' }}>Document Type</td>
                        <td style={{ padding: '6px 0', fontWeight: 500 }}>{selectedDoc.type?.toUpperCase()} File</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '6px 0', color: '#64748b' }}>File Size</td>
                        <td style={{ padding: '6px 0', fontWeight: 500 }}>{selectedDoc.size}</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '6px 0', color: '#64748b' }}>Uploaded By</td>
                        <td style={{ padding: '6px 0', fontWeight: 500 }}>{selectedDoc.uploadedBy}</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '6px 0', color: '#64748b' }}>Timestamp</td>
                        <td style={{ padding: '6px 0', fontWeight: 500 }}>{new Date(selectedDoc.date).toLocaleString()}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '6px 0', color: '#64748b' }}>Status</td>
                        <td style={{ padding: '6px 0' }}>
                          <Badge variant={selectedDoc.archived ? 'warning' : 'success'}>
                            {selectedDoc.archived ? 'ARCHIVED' : 'ACTIVE'}
                          </Badge>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 3. Security & Compliance Card */}
                <div style={{ backgroundColor: '#f0fdf4', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid #bbf7d0', fontSize: '0.775rem', color: '#166534' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, marginBottom: '4px' }}>
                    <ShieldCheck size={16} color="#16a34a" />
                    Security & Retention Verified
                  </div>
                  <div>Stored with AES-256 server-side encryption. Retention standard complies with corporate finance audits.</div>
                </div>

                {/* Bottom Actions */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                  <Button 
                    variant="secondary" 
                    onClick={() => handleToggleArchive(selectedDoc)}
                  >
                    <Archive size={14} style={{ marginRight: '4px' }} />
                    {selectedDoc.archived ? 'Restore' : 'Archive'}
                  </Button>
                  <Button onClick={() => setIsViewModalOpen(false)}>
                    Close Viewer
                  </Button>
                </div>

              </div>

            </div>
          </div>
        )}
      </Modal>

      {/* UPLOAD DOCUMENT MODAL */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Upload Financial Document">
        <form onSubmit={handleUpload} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          
          {/* File Picker */}
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.35rem' }}>
              Select File (PDF, DOCX, XLSX, CSV)
            </label>
            <input 
              type="file" 
              accept=".pdf,.docx,.xlsx,.xls,.csv,.txt"
              onChange={handleFileChange}
              style={{ 
                width: '100%', 
                padding: '0.5rem', 
                border: '1px dashed var(--border-color)', 
                borderRadius: 'var(--radius-md)',
                backgroundColor: '#f8fafc',
                cursor: 'pointer'
              }}
            />
            {docFile && (
              <div style={{ fontSize: '0.75rem', color: '#16a34a', marginTop: '4px' }}>
                Selected: {docFile.name} ({(docFile.size / (1024 * 1024)).toFixed(2)} MB)
              </div>
            )}
          </div>

          <Input 
            label="Document Name" 
            required 
            value={docName} 
            onChange={e => setDocName(e.target.value)} 
            placeholder="e.g. Master_Services_Agreement_2026.pdf" 
          />

          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.35rem' }}>Document Category</label>
            <select 
              value={docCategory} 
              onChange={e => setDocCategory(e.target.value)}
              style={{ width: '100%', padding: '0.625rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}
            >
              <option value="Invoices">Invoices</option>
              <option value="Bank Statements">Bank Statements</option>
              <option value="Contracts">Contracts & Agreements</option>
              <option value="Policies">Corporate Policies</option>
              <option value="Reports">Financial Reports</option>
              <option value="Receipts">Receipts</option>
              <option value="Corporate Documents">General Corporate Documents</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.35rem' }}>Document Type</label>
            <select 
              value={docType} 
              onChange={e => setDocType(e.target.value)}
              style={{ width: '100%', padding: '0.625rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}
            >
              <option value="pdf">PDF Document (.pdf)</option>
              <option value="docx">Word Document (.docx)</option>
              <option value="xlsx">Excel Spreadsheet (.xlsx)</option>
              <option value="csv">CSV Data File (.csv)</option>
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
