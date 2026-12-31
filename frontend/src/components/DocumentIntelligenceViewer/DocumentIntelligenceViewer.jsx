import React, { useState, useMemo } from 'react';
import { 
  Sparkles, 
  Copy, 
  Check, 
  Maximize2, 
  Minimize2, 
  FileText, 
  Code, 
  Printer, 
  ShieldAlert, 
  Calendar, 
  Bot, 
  Crosshair, 
  CheckCircle2,
  ExternalLink
} from 'lucide-react';
import { parseAndFormatIntelligence } from './intelligenceParser';
import './DocumentIntelligenceViewer.css';

export const DocumentIntelligenceViewer = ({ 
  analysis, 
  title = "AI End-to-End Document Intelligence",
  subtitle = "Forensic Multi-Dimensional Audit by Talfyn AI",
  compact = false,
  showActions = true
}) => {
  const [viewMode, setViewMode] = useState('executive'); // 'executive' | 'raw'
  const [copied, setCopied] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const parsed = useMemo(() => {
    return parseAndFormatIntelligence(analysis || '');
  }, [analysis]);

  if (!analysis) {
    return (
      <div className="intel-empty-state">
        <Sparkles size={24} color="#94a3b8" />
        <p>No document intelligence analysis available for this document.</p>
      </div>
    );
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(analysis);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>${parsed.metadata?.title || 'Financial Intelligence Analysis'}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #1e293b; line-height: 1.6; }
            h1 { color: #0a3a74; border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 20px; font-size: 24px; }
            h2, h3 { color: #0f172a; margin-top: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }
            table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }
            th { background-color: #f1f5f9; font-weight: 600; }
            blockquote { background: #f8fafc; border-left: 4px solid #0a3a74; margin: 16px 0; padding: 12px 16px; border-radius: 4px; }
            code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-family: monospace; }
          </style>
        </head>
        <body>
          <h1>${parsed.metadata?.title || title}</h1>
          <div>${parsed.html}</div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 400);
  };

  const renderContent = (inModal = false) => {
    if (viewMode === 'raw') {
      return (
        <div className="intel-raw-container">
          <pre className="intel-raw-code">{analysis}</pre>
        </div>
      );
    }

    return (
      <div className="intel-executive-container">
        {/* Hero Metadata Banner if title/metadata extracted */}
        {parsed.metadata?.title && (
          <div className="intel-hero-banner">
            <div className="intel-hero-top">
              <span className="intel-hero-chip">
                <span className="intel-pulse"></span>
                AUTONOMOUS AP COMPLIANCE AUDIT
              </span>
              {parsed.metadata.date && (
                <span className="intel-date-badge">
                  <Calendar size={13} /> {parsed.metadata.date}
                </span>
              )}
            </div>

            <h2 className="intel-hero-title">{parsed.metadata.title}</h2>

            <div className="intel-meta-grid">
              {parsed.metadata.assistant && (
                <div className="intel-meta-item">
                  <Bot size={15} className="intel-meta-icon" />
                  <div>
                    <span className="intel-meta-label">Intelligence Agent</span>
                    <strong className="intel-meta-value">{parsed.metadata.assistant}</strong>
                  </div>
                </div>
              )}

              {parsed.metadata.scope && (
                <div className="intel-meta-item">
                  <Crosshair size={15} className="intel-meta-icon" />
                  <div>
                    <span className="intel-meta-label">Audit Scope</span>
                    <strong className="intel-meta-value">{parsed.metadata.scope}</strong>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Enhanced Formatted Document Intelligence Body */}
        <div 
          className="intel-body-content"
          dangerouslySetInnerHTML={{ __html: parsed.html }}
        />
      </div>
    );
  };

  return (
    <div className={`document-intelligence-card ${compact ? 'compact' : ''}`}>
      {/* Card Header & Controls */}
      <div className="intel-card-header">
        <div className="intel-header-info">
          <div className="intel-title-row">
            <span className="intel-icon-badge">
              <Sparkles size={16} />
            </span>
            <h3 className="intel-main-title">{title}</h3>
            <span className="intel-agent-badge">Qwen 3 DeepAudit</span>
          </div>
          {!compact && <p className="intel-main-subtitle">{subtitle}</p>}
        </div>

        {showActions && (
          <div className="intel-header-actions">
            {/* View Switcher */}
            <div className="intel-view-toggle">
              <button 
                type="button"
                className={`toggle-btn ${viewMode === 'executive' ? 'active' : ''}`}
                onClick={() => setViewMode('executive')}
                title="Executive Styled Presentation"
              >
                <FileText size={14} /> Formatted
              </button>
              <button 
                type="button"
                className={`toggle-btn ${viewMode === 'raw' ? 'active' : ''}`}
                onClick={() => setViewMode('raw')}
                title="Raw Markdown Source"
              >
                <Code size={14} /> Raw
              </button>
            </div>

            {/* Copy Button */}
            <button 
              type="button"
              className="action-icon-btn" 
              onClick={handleCopy}
              title={copied ? "Copied to clipboard!" : "Copy Full Analysis"}
            >
              {copied ? <Check size={16} color="#16a34a" /> : <Copy size={16} />}
            </button>

            {/* Print Button */}
            <button 
              type="button"
              className="action-icon-btn" 
              onClick={handlePrint}
              title="Print / Save Audit Summary"
            >
              <Printer size={16} />
            </button>

            {/* Expand / Fullscreen Button */}
            <button 
              type="button"
              className="action-icon-btn" 
              onClick={() => setIsModalOpen(true)}
              title="Expand to Fullscreen View"
            >
              <Maximize2 size={16} />
            </button>
          </div>
        )}
      </div>

      {/* Render Main Content */}
      <div className="intel-card-scrollable">
        {renderContent(false)}
      </div>

      {/* Fullscreen Interactive Modal */}
      {isModalOpen && (
        <div className="intel-modal-backdrop" onClick={() => setIsModalOpen(false)}>
          <div className="intel-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="intel-modal-header">
              <div className="intel-modal-title-group">
                <div className="intel-icon-badge">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h3 className="intel-modal-title">{parsed.metadata?.title || title}</h3>
                  <p className="intel-modal-subtitle">Autonomous Enterprise Financial & Compliance Audit Report</p>
                </div>
              </div>

              <div className="intel-modal-actions">
                <button 
                  type="button"
                  className="intel-modal-btn" 
                  onClick={handleCopy}
                >
                  {copied ? <Check size={16} color="#16a34a" /> : <Copy size={16} />}
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>

                <button 
                  type="button"
                  className="intel-modal-btn" 
                  onClick={handlePrint}
                >
                  <Printer size={16} />
                  <span>Print Report</span>
                </button>

                <button 
                  type="button"
                  className="intel-modal-close" 
                  onClick={() => setIsModalOpen(false)}
                  title="Close Fullscreen"
                >
                  <Minimize2 size={18} />
                </button>
              </div>
            </div>

            <div className="intel-modal-body">
              {renderContent(true)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
