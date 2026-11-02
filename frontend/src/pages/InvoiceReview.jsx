import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Input } from '../components/Input/Input';
import { Badge } from '../components/Badge/Badge';
import './InvoiceReview.css';

export const InvoiceReview = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [invoice, setInvoice] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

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
            <h1 className="page-title">Review Invoice</h1>
            <p className="page-subtitle">
              AI Extraction Confidence: <Badge variant="success">{(extractedData.confidence * 100).toFixed(0) || '95'}% High</Badge>
              <span style={{ marginLeft: '1rem', color: 'var(--text-secondary)' }}>Status: {invoice.status}</span>
            </p>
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

      <div className="review-split-view">
        {/* Left Side: Document Viewer */}
        <div className="document-viewer">
          <div className="viewer-toolbar">
            <span>Original Document Viewer</span>
            <a href={`http://localhost:8000${invoice.fileUrl}`} target="_blank" rel="noreferrer" style={{ fontSize: '0.875rem', color: 'var(--brand-primary)' }}>Open in new tab</a>
          </div>
          <div className="viewer-content">
             {/* If it's an image, render img, if PDF render embed/iframe. We'll use a generic object tag which handles both fairly well, or img as fallback. */}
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
                  style={{ maxWidth: '100%', height: 'auto', objectFit: 'contain' }}
                />
             )}
          </div>
        </div>

        {/* Right Side: Extracted Data Form */}
        <div className="extracted-data-panel">
          
          {/* Automatically display Risk alerts based on DB */}
          {invoice.risk_level === 'high' && invoice.findings && invoice.findings.length > 0 && (
            <div className="risk-warning" style={{ marginBottom: '1.5rem', backgroundColor: '#fffbeb', border: '1px solid #f59e0b' }}>
              <AlertTriangle size={24} color="#f59e0b" style={{ flexShrink: 0 }} />
              <div>
                <strong>High Risk Detected: {invoice.findings[0].title}</strong>
                <p style={{ marginTop: '0.25rem' }}>{invoice.findings[0].description}</p>
              </div>
            </div>
          )}

          {invoice.explanation && (
            <div className="ai-explanation" style={{ marginBottom: '1.5rem', padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <h4 style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.875rem', fontWeight: 600, margin: 0 }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 8V4H8"></path><rect width="16" height="12" x="4" y="8" rx="2"></rect><path d="M2 14h2"></path><path d="M20 14h2"></path><path d="M15 13v2"></path><path d="M9 13v2"></path></svg>
                Qwen Risk Analysis
              </h4>
              <p style={{ fontSize: '0.875rem', marginTop: '0.5rem', color: '#475569', marginBottom: 0 }}>{invoice.explanation}</p>
            </div>
          )}

          <div className="panel-section">
            <h3>Vendor Details</h3>
            <div className="form-grid">
              {/* If AI hasn't extracted it yet, show processing */}
              <Input label="Supplier Name" defaultValue={extractedData.vendor || 'Processing...'} readOnly />
              <Input label="Supplier ID (ERP Match)" defaultValue={extractedData.vendor ? "VEND-AUTO" : ''} readOnly />
            </div>
          </div>

          <div className="panel-section">
            <h3>Invoice Details</h3>
            <div className="form-grid">
              <Input label="Invoice Number" defaultValue={extractedData.invoiceNumber || `INV-${String(invoice._id).slice(-6).toUpperCase()}`} readOnly />
              <Input label="Invoice Date" defaultValue={extractedData.date ? new Date(extractedData.date).toISOString().split('T')[0] : ''} type="date" readOnly />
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
                    label="Subtotal" 
                    defaultValue={subVal.toFixed(2)} 
                    type="number" 
                    readOnly 
                  />
                  <Input 
                    label="Tax Amount" 
                    defaultValue={taxVal.toFixed(2)} 
                    type="number" 
                    readOnly 
                  />
                </div>
                <div className="grand-total">
                  <span>Total Amount</span>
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
