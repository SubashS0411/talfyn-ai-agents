import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  FileText, 
  Sparkles, 
  Columns,
  ExternalLink 
} from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Input } from '../components/Input/Input';
import { Badge } from '../components/Badge/Badge';
import { DocumentIntelligenceViewer } from '../components/DocumentIntelligenceViewer/DocumentIntelligenceViewer';
import './InvoiceReview.css';

export const InvoiceReview = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [invoice, setInvoice] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [splitLayout, setSplitLayout] = useState('split'); // 'split' | 'document' | 'intelligence'

  useEffect(() => {
    const fetchInvoice = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`http://localhost:8000/api/invoices/${id}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!res.ok) throw new Error('Failed to load invoice details');
        
        const data = await res.json();
        setInvoice(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };
    fetchInvoice();
  }, [id]);

  const handleAction = async (actionType) => {
    setIsProcessing(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/invoices/${id}/${actionType}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!res.ok) throw new Error(`Failed to ${actionType} invoice`);
      navigate('/invoices'); // Go back to list on success
    } catch (err) {
      alert(err.message);
      setIsProcessing(false);
    }
  };

  if (isLoading) return <div style={{ padding: '2rem', textAlign: 'center' }}>Loading invoice data...</div>;
  if (error) return <div style={{ padding: '2rem', color: 'red' }}>Error: {error}</div>;
  if (!invoice) return <div style={{ padding: '2rem' }}>Invoice not found.</div>;

  const extractedData = invoice.extractedData || {};

  return (
    <div className="invoice-review-page">
      <header className="review-header">
        <div className="review-header-left">
          <button className="back-btn" onClick={() => navigate('/invoices')}>
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="page-title">Review Invoice & AI Audit</h1>
            <p className="page-subtitle">
              AI Extraction Confidence: <Badge variant="success">{((extractedData.confidence || 0.95) * 100).toFixed(0)}% High</Badge>
              <span style={{ marginLeft: '1rem', color: 'var(--text-secondary)' }}>Status: {invoice.status}</span>
              {invoice.risk_level && (
                <span style={{ marginLeft: '0.75rem' }}>
                  <Badge variant={invoice.risk_level === 'high' ? 'danger' : (invoice.risk_level === 'low' ? 'success' : 'warning')}>
                    Risk: {invoice.risk_level.toUpperCase()}
                  </Badge>
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="review-header-middle">
          {/* Layout Mode Toggles */}
          <div className="review-layout-toggles">
            <button 
              type="button" 
              className={`layout-btn ${splitLayout === 'split' ? 'active' : ''}`}
              onClick={() => setSplitLayout('split')}
              title="Side-by-Side Split View"
            >
              <Columns size={15} /> Split
            </button>
            <button 
              type="button" 
              className={`layout-btn ${splitLayout === 'document' ? 'active' : ''}`}
              onClick={() => setSplitLayout('document')}
              title="Focus Original Document Viewer"
            >
              <FileText size={15} /> Document
            </button>
            <button 
              type="button" 
              className={`layout-btn ${splitLayout === 'intelligence' ? 'active' : ''}`}
              onClick={() => setSplitLayout('intelligence')}
              title="Focus AI End-to-End Intelligence Analysis"
            >
              <Sparkles size={15} /> Intelligence
            </button>
          </div>
        </div>

        <div className="review-header-actions">
          <Button variant="secondary" onClick={() => handleAction('reject')} disabled={isProcessing || invoice.status === 'approved' || invoice.status === 'rejected'}>
            <XCircle size={18} style={{ marginRight: '0.5rem' }} /> Reject
          </Button>
          <Button onClick={() => handleAction('approve')} disabled={isProcessing || invoice.status === 'approved' || invoice.status === 'rejected'}>
            <CheckCircle size={18} style={{ marginRight: '0.5rem' }} /> Approve & Process
          </Button>
        </div>
      </header>

      <div className={`review-split-view layout-${splitLayout}`}>
        {/* Left Side: Document Viewer */}
        <div className="document-viewer">
          <div className="viewer-toolbar">
            <span>Original Document Viewer</span>
            <a href={`http://localhost:8000${invoice.fileUrl}`} target="_blank" rel="noreferrer" style={{ fontSize: '0.875rem', color: '#89dad2', display: 'flex', alignItems: 'center', gap: '4px' }}>
              Open in new tab <ExternalLink size={13} />
            </a>
          </div>
          <div className="viewer-content">
             {((invoice.fileName || invoice.fileUrl || '').toLowerCase().endsWith('.pdf')) ? (
                <object 
                  data={`http://localhost:8000${invoice.fileUrl}`} 
                  type="application/pdf" 
                  width="100%" 
                  height="100%"
                >
                  <p>Unable to display PDF. <a href={`http://localhost:8000${invoice.fileUrl}`}>Download</a> instead.</p>
                </object>
             ) : (
                <img 
                  src={`http://localhost:8000${invoice.fileUrl}`} 
                  alt="Invoice Document" 
                  style={{ maxWidth: '100%', height: 'auto', objectFit: 'contain', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}
                />
             )}
          </div>
        </div>

        {/* Right Side: Formatted AI Intelligence & Extracted Data Form */}
        <div className="extracted-data-panel">
          
          {/* Risk Alerts */}
          {invoice.risk_level === 'high' && invoice.findings && invoice.findings.length > 0 && (
            <div className="risk-warning" style={{ marginBottom: '0.5rem', backgroundColor: '#fffbeb', border: '1px solid #f59e0b', padding: '1rem', borderRadius: '10px', display: 'flex', gap: '12px' }}>
              <AlertTriangle size={24} color="#f59e0b" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong style={{ color: '#b45309', fontSize: '0.95rem' }}>High Risk Flagged: {invoice.findings[0].title}</strong>
                <p style={{ marginTop: '0.25rem', color: '#92400e', fontSize: '0.85rem', lineHeight: '1.5' }}>{invoice.findings[0].description}</p>
              </div>
            </div>
          )}

          {/* AI End-to-End Document Intelligence Analysis - Professionally Formatted */}
          {(invoice.detailedAnalysis || invoice.explanation) && (
            <DocumentIntelligenceViewer 
              analysis={invoice.detailedAnalysis || invoice.explanation}
              title="AI End-to-End Document Intelligence"
              subtitle="Forensic Multi-Dimensional AP Compliance Audit"
            />
          )}

          <div className="panel-section">
            <h3>Vendor & Issuer Details</h3>
            <div className="form-grid">
              <Input label="Supplier / Institution" defaultValue={extractedData.vendor || 'Processing...'} readOnly />
              <Input label="Supplier ID (ERP Match)" defaultValue={extractedData.vendor ? "VEND-AUTO" : ''} readOnly />
            </div>
          </div>

          <div className="panel-section">
            <h3>Invoice & Reference Details</h3>
            <div className="form-grid">
              <Input label="Invoice / URN Number" defaultValue={extractedData.invoiceNumber || `INV-${String(invoice._id).slice(-6).toUpperCase()}`} readOnly />
              <Input label="Document Date" defaultValue={extractedData.date ? new Date(extractedData.date).toISOString().split('T')[0] : ''} type="date" readOnly />
            </div>
          </div>

          {(() => {
            const subVal = extractedData.subtotal !== undefined && extractedData.subtotal !== null
              ? Number(extractedData.subtotal)
              : Number((extractedData.grandTotal || extractedData.amount || 0) - (extractedData.taxAmount || 0));
            const taxVal = extractedData.taxAmount !== undefined && extractedData.taxAmount !== null
              ? Number(extractedData.taxAmount)
              : 0;
            let totalVal = Number(extractedData.grandTotal || extractedData.amount || 0);

            // Mathematical consistency guard: Total Amount = Subtotal + Tax Amount
            if (subVal > 0 && taxVal > 0 && (Math.abs(totalVal - subVal) < 0.01 || totalVal < subVal + taxVal)) {
              totalVal = Number((subVal + taxVal).toFixed(2));
            }

            return (
              <div className="panel-section totals-section">
                <div className="form-grid">
                  <Input 
                    label="Subtotal / Taxable Value" 
                    defaultValue={subVal.toFixed(2)} 
                    type="number" 
                    readOnly 
                  />
                  <Input 
                    label="Tax Amount (GST / VAT)" 
                    defaultValue={taxVal.toFixed(2)} 
                    type="number" 
                    readOnly 
                  />
                </div>
                <div className="grand-total">
                  <span>Grand Total Payable</span>
                  <span className="amount">₹{totalVal.toFixed(2)}</span>
                </div>
              </div>
            );
          })()}

        </div>
      </div>
    </div>
  );
};
