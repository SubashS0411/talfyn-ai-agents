import { marked } from 'marked';
import DOMPurify from 'dompurify';

// Configure marked with GFM options
marked.setOptions({
  gfm: true,
  breaks: true
});

function sanitizeHtml(rawHtml) {
  if (typeof window !== 'undefined') {
    try {
      const purify = (typeof DOMPurify === 'function' ? DOMPurify(window) : DOMPurify) || window?.DOMPurify;
      const sanitizeFn = purify?.sanitize?.bind(purify) || DOMPurify?.sanitize?.bind(DOMPurify);
      if (typeof sanitizeFn === 'function') {
        return sanitizeFn(rawHtml, {
          ADD_ATTR: ['title', 'target', 'class', 'style', 'width', 'height'],
          ADD_TAGS: ['span', 'code', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'div', 'p', 'h1', 'h2', 'h3', 'h4', 'hr', 'ul', 'ol', 'li', 'strong', 'em', 'br', 'blockquote', 'a']
        });
      }
    } catch (e) {
      console.warn('DOMPurify note:', e);
    }
  }
  return rawHtml;
}

export function parseAndFormatIntelligence(markdownText) {
  if (!markdownText || typeof markdownText !== 'string') {
    return { html: '', raw: '', metadata: null };
  }

  const raw = markdownText.trim();

  // Extract metadata if present
  let metadata = {
    title: '',
    assistant: '',
    date: '',
    scope: ''
  };

  const titleMatch = raw.match(/^#\s+(.+)$/m);
  if (titleMatch) metadata.title = titleMatch[1].trim();

  const assistantMatch = raw.match(/\*\*AI Assistant:\*\*\s*(.+)$/m);
  if (assistantMatch) metadata.assistant = assistantMatch[1].trim();

  const dateMatch = raw.match(/\*\*Document Date:\*\*\s*(.+)$/m);
  if (dateMatch) metadata.date = dateMatch[1].trim();

  const scopeMatch = raw.match(/\*\*Analysis Scope:\*\*\s*(.+)$/m);
  if (scopeMatch) metadata.scope = scopeMatch[1].trim();

  // Convert Markdown to HTML
  let rawHtml = marked.parse(raw);

  // 1. Wrap tables in responsive wrapper and add styling class
  rawHtml = rawHtml.replace(
    /<table>([\s\S]*?)<\/table>/g,
    '<div class="intel-table-wrapper"><table class="intel-table">$1</table></div>'
  );

  // 2. Format status, recommendation, and risk badges in tables & text
  const badgeReplacements = [
    { pattern: /⚠️\s*Moderate Risk/gi, cls: 'badge-warning', icon: '⚠️', text: 'Moderate Risk' },
    { pattern: /⚠️\s*High Risk/gi, cls: 'badge-danger', icon: '🚨', text: 'High Risk' },
    { pattern: /✅\s*Low/gi, cls: 'badge-success', icon: '🛡️', text: 'Low Risk' },
    { pattern: /❌\s*None/gi, cls: 'badge-neutral', icon: '✓', text: 'None Detected' },
    { pattern: /✅\s*Request Clarification/gi, cls: 'badge-info', icon: '❓', text: 'Request Clarification' },
    { pattern: /❌\s*Do Not Approve(?: Without Verification)?/gi, cls: 'badge-danger', icon: '⛔', text: 'Do Not Approve' },
    { pattern: /📌\s*Escalation Required/gi, cls: 'badge-escalate', icon: '⚡', text: 'Escalation Required' },
    { pattern: /Completed Payment/gi, cls: 'badge-success', icon: '✓', text: 'Completed Payment' }
  ];

  for (const { pattern, cls, icon, text } of badgeReplacements) {
    rawHtml = rawHtml.replace(pattern, `<span class="intel-pill ${cls}"><span class="intel-pill-icon">${icon}</span> ${text}</span>`);
  }

  // 3. Format primary identifiers (UPI ID, Google Transaction ID, etc.)
  rawHtml = rawHtml.replace(
    /<code>([a-zA-Z0-9_-]{8,})<\/code>/g,
    '<code class="intel-id-code" title="Click to copy ID" onclick="navigator.clipboard.writeText(\'$1\');">$1</code>'
  );

  // 4. Transform blockquotes into specialized executive callout cards
  rawHtml = rawHtml.replace(/<blockquote>([\s\S]*?)<\/blockquote>/g, (match, content) => {
    let calloutClass = 'callout-info';
    let title = 'Audit Note';
    let icon = '🔍';

    if (content.includes('⚠️') || /observation/i.test(content)) {
      calloutClass = 'callout-warning';
      title = 'Auditor Observation';
      icon = '⚠️';
    } else if (content.includes('📌') || /inference/i.test(content)) {
      calloutClass = 'callout-insight';
      title = 'Critical Financial Inference';
      icon = '📌';
    } else if (content.includes('🚩') || /compliance gap|tax law/i.test(content)) {
      calloutClass = 'callout-danger';
      title = 'Regulatory & Tax Compliance Gap';
      icon = '🚩';
    } else if (content.includes('📝')) {
      calloutClass = 'callout-summary';
      title = 'Audit Takeaway & Action';
      icon = '📝';
    }

    // Strip leading icon markers if present inside paragraph
    let cleanContent = content
      .replace(/<p>\s*([🔍⚠️📌🚩📝]|&gt;)?\s*(?:<strong>)?(Note|Observation|Critical Inference|Key Compliance Gap):?(?:<\/strong>)?\s*:?/i, '<p>')
      .replace(/<p>\s*[🔍⚠️📌🚩📝]\s*/i, '<p>')
      .trim();

    return `
      <div class="intel-callout ${calloutClass}">
        <div class="intel-callout-header">
          <span class="intel-callout-icon">${icon}</span>
          <span class="intel-callout-title">${title}</span>
        </div>
        <div class="intel-callout-body">
          ${cleanContent}
        </div>
      </div>
    `;
  });

  // 5. Enhance Section Headings (## 1. DOCUMENT CLASSIFICATION & PURPOSE)
  rawHtml = rawHtml.replace(/<h2>(?:(\d+)\.\s*)?(.*?)<\/h2>/g, (match, num, titleText) => {
    const numBadge = num ? `<span class="intel-section-num">${num}</span>` : '';
    return `
      <div class="intel-section-heading">
        ${numBadge}
        <h3 class="intel-section-title">${titleText}</h3>
      </div>
    `;
  });

  // 6. Enhance Document Header (H1) and Meta Paragraph
  if (metadata.title) {
    // Hide the original h1 tag since we'll render it in our dedicated hero banner
    rawHtml = rawHtml.replace(/<h1>.*?<\/h1>/i, '');
  }

  // Remove the raw metadata paragraph if we extracted metadata
  if (metadata.assistant || metadata.date || metadata.scope) {
    rawHtml = rawHtml.replace(/<p>\s*<strong>AI Assistant:<\/strong>[\s\S]*?<\/p>/i, '');
  }

  // Clean empty hr tags or sequential breaks
  rawHtml = rawHtml.replace(/<hr>\s*<hr>/g, '<hr>');

  // Sanitize
  const sanitizedHtml = sanitizeHtml(rawHtml);

  return {
    html: sanitizedHtml,
    raw,
    metadata
  };
}
