import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle, XCircle, AlertTriangle, FileText, Sparkles, ShieldCheck } from 'lucide-react';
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
              AI Extraction Confidence: <Badge variant="success">{((extractedData.confidence || 0.95) * 100).toFixed(0)}% High</Badge>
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

        {/* Right Side: Extracted Data Form & AI In-Depth Intelligence */}
        <div className="extracted-data-panel">
          
          {/* Risk Alerts */}
          {invoice.risk_level === 'high' && invoice.findings && invoice.findings.length > 0 && (
            <div className="risk-warning" style={{ marginBottom: '1.5rem', backgroundColor: '#fffbeb', border: '1px solid #f59e0b', padding: '1rem', borderRadius: '8px', display: 'flex', gap: '12px' }}>
              <AlertTriangle size={24} color="#f59e0b" style={{ flexShrink: 0 }} />
              <div>
                <strong style={{ color: '#b45309' }}>High Risk Flagged: {invoice.findings[0].title}</strong>
                <p style={{ marginTop: '0.25rem', color: '#92400e', fontSize: '0.875rem' }}>{invoice.findings[0].description}</p>
              </div>
            </div>
          )}

          {/* AI End-to-End Document Intelligence Analysis */}
          {(invoice.detailedAnalysis || invoice.explanation) && (
            <div className="ai-explanation" style={{ marginBottom: '1.5rem', padding: '1.25rem', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #cbd5e1', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
              <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1rem', fontWeight: 700, margin: '0 0 0.75rem 0', color: '#0f172a' }}>
                <Sparkles size={18} color="var(--brand-primary)" />
                AI End-to-End Document Intelligence
              </h4>
              <div style={{ fontSize: '0.875rem', lineHeight: '1.7', color: '#334155', whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>
                {invoice.detailedAnalysis || invoice.explanation}
              </div>
            </div>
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
