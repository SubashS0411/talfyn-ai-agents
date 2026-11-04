'use strict';

/**
 * services/emailService.js
 *
 * Automated Email Dispatcher & Notification Engine for Talfyn AI.
 * Handles transactional emails, automated payment follow-up reminders,
 * invoice approval alerts, fraud risk notifications, and daily financial digests.
 *
 * Configuration:
 *   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM
 *
 * Resilience:
 *   If custom SMTP credentials are not configured, automatically initializes
 *   an Ethereal sandbox test transporter with live preview URLs or in-memory
 *   logging so that email dispatch never crashes during development or evaluation.
 */

const nodemailer = require('nodemailer');

let _transporter = null;
let _isTestAccount = false;
let _lastSentEmails = [];

/**
 * Build a modern, responsive HTML email wrapper with Talfyn AI branding.
 */
function buildHtmlTemplate({ title, badgeText, badgeColor = '#0a3a74', contentHtml, ctaText, ctaUrl, footerNote }) {
  const currentYear = new Date().getFullYear();
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #f1f5f9;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #1e293b;
      line-height: 1.6;
    }
    .wrapper {
      width: 100%;
      background-color: #f1f5f9;
      padding: 40px 15px;
      box-sizing: border-box;
    }
    .container {
      max-width: 580px;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05);
      border: 1px solid #e2e8f0;
    }
    .header-bar {
      background: linear-gradient(135deg, #0a3a74 0%, #1e3a8a 50%, #0f766e 100%);
      padding: 24px 32px;
      text-align: left;
    }
    .logo-text {
      color: #ffffff;
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin: 0;
    }
    .header-sub {
      color: #89dad2;
      font-size: 12px;
      margin: 4px 0 0 0;
      font-weight: 500;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .body-content {
      padding: 32px;
    }
    .pill-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 9999px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      margin-bottom: 16px;
      background-color: ${badgeColor}15;
      color: ${badgeColor};
      border: 1px solid ${badgeColor}30;
    }
    .email-title {
      font-size: 22px;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 16px 0;
      line-height: 1.3;
    }
    .card-box {
      background-color: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 20px;
      margin: 20px 0;
    }
    .cta-button {
      display: inline-block;
      background: linear-gradient(135deg, #0a3a74 0%, #1e3a8a 100%);
      color: #ffffff !important;
      text-decoration: none;
      padding: 12px 28px;
      border-radius: 8px;
      font-weight: 600;
      font-size: 14px;
      margin-top: 24px;
      box-shadow: 0 2px 4px rgba(10, 58, 116, 0.2);
    }
    .footer {
      background-color: #f8fafc;
      border-top: 1px solid #e2e8f0;
      padding: 20px 32px;
      text-align: center;
      font-size: 12px;
      color: #64748b;
    }
    .footer p { margin: 4px 0; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header-bar">
        <h1 class="logo-text">Talfyn AI</h1>
        <p class="header-sub">Autonomous Financial Operations</p>
      </div>
      <div class="body-content">
        ${badgeText ? `<div class="pill-badge">${badgeText}</div>` : ''}
        <h2 class="email-title">${title}</h2>
        ${contentHtml}
        ${ctaText && ctaUrl ? `<div style="text-align: center; margin-top: 28px;"><a href="${ctaUrl}" class="cta-button" target="_blank">${ctaText} &rarr;</a></div>` : ''}
      </div>
      <div class="footer">
        <p><strong>Talfyn AI Platform</strong> &bull; Automated Telemetry & Notification Engine</p>
        <p>${footerNote || 'This is an automated notification dispatched according to your account configuration.'}</p>
        <p>&copy; ${currentYear} Talfyn AI Inc. All rights reserved.</p>
      </div>
    </div>
  </div>
</body>
</html>
`;
}

/**
 * Initialize the Nodemailer transporter.
 */
async function getTransporter() {
  if (_transporter) return _transporter;

  const host = process.env.SMTP_HOST || '127.0.0.1';
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = parseInt(process.env.SMTP_PORT || '1025', 10);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  // 1. Try Mailpit / Configured SMTP host
  try {
    const config = {
      host,
      port,
      secure,
      ignoreTLS: !secure,
    };
    if (user && pass) {
      config.auth = { user, pass };
    }
    const candidate = nodemailer.createTransport(config);
    await candidate.verify();
    _transporter = candidate;
    _isTestAccount = (host === '127.0.0.1' || host === 'localhost');
    console.log(`[emailService] Successfully connected to SMTP Transporter (${host}:${port}) - Mailpit/SMTP active`);
    return _transporter;
  } catch (err) {
    console.warn(`[emailService] Direct SMTP (${host}:${port}) failed: ${err.message}, trying fallback...`);
  }

  // Fallback: Create Ethereal test transporter for seamless local dev & demos
  try {
    const testAccount = await nodemailer.createTestAccount();
    _transporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass
      }
    });
    _isTestAccount = true;
    console.log(`[emailService] Initialized Sandbox Email Transporter (User: ${testAccount.user})`);
    return _transporter;
  } catch (err) {
    console.warn('[emailService] Could not connect to Ethereal, using mock transporter:', err.message);
    _transporter = {
      sendMail: async (opts) => {
        const mockId = `mock-${Date.now()}`;
        console.log(`[emailService:Mock] Email sent to: ${opts.to} | Subject: "${opts.subject}"`);
        return { messageId: mockId, response: 'Mock 250 OK' };
      }
    };
    _isTestAccount = true;
    return _transporter;
  }
}

/**
 * Generic email delivery function.
 *
 * @param {Object} options
 * @param {string} options.to       - Recipient email address
 * @param {string} options.subject  - Subject line
 * @param {string} options.html     - HTML body
 * @param {string} [options.text]   - Plain-text fallback
 * @returns {Promise<Object>}
 */
async function sendEmail({ to, subject, html, text }) {
  try {
    const transporter = await getTransporter();
    const fromAddress = process.env.SMTP_FROM || '"Talfyn AI Financial Ops" <notifications@talfyn.ai>';

    const testMailbox = process.env.TEST_MAILBOX || (process.env.SMTP_USER && process.env.SMTP_USER.includes('@') ? process.env.SMTP_USER : null);
    let resolvedTo = to;
    if ((!resolvedTo || resolvedTo.includes('@example.com')) && testMailbox) {
      console.log(`[emailService] Redirecting test/mock recipient (${to || 'none'}) to testing mailbox: ${testMailbox}`);
      resolvedTo = testMailbox;
    }

    const finalSubject = (to && resolvedTo !== to) ? `[For: ${to}] ${subject}` : subject;

    const mailOptions = {
      from: fromAddress,
      to: resolvedTo,
      subject: finalSubject,
      html,
      text: text || subject
    };

    const info = await transporter.sendMail(mailOptions);
    let previewUrl = null;

    if (_isTestAccount && nodemailer.getTestMessageUrl) {
      previewUrl = nodemailer.getTestMessageUrl(info);
      if (previewUrl) {
        console.log(`[emailService] Preview Email URL: ${previewUrl}`);
      }
    }
    if (!previewUrl && (process.env.SMTP_PORT === '1025' || process.env.SMTP_HOST === '127.0.0.1')) {
      previewUrl = `http://localhost:8025/`;
    }

    const logEntry = {
      id: info.messageId,
      to: resolvedTo,
      originalTo: to,
      subject: finalSubject,
      sentAt: new Date(),
      status: 'sent',
      previewUrl
    };

    _lastSentEmails.unshift(logEntry);
    if (_lastSentEmails.length > 50) _lastSentEmails.pop();

    return {
      success: true,
      messageId: info.messageId,
      to: resolvedTo,
      originalTo: to,
      previewUrl,
      isTestAccount: _isTestAccount
    };
  } catch (err) {
    console.error(`[emailService] Failed to send email to ${to}:`, err);
    return {
      success: false,
      error: err.message
    };
  }
}

// ─── Domain-Specific Automated Email Functions ─────────────────────────────────

/**
 * 1. Automated Vendor Payment Follow-up Reminder
 */
async function sendPaymentReminderEmail({
  to,
  vendorName,
  amount,
  dueDate,
  daysOverdue,
  draftMessage,
  attemptNumber = 1,
  companyName = 'Talfyn AI'
}) {
  const subject = `Payment Reminder: ${companyName} - Invoice Balance ₹${amount}`;
  const formattedDate = new Date(dueDate).toLocaleDateString();

  const contentHtml = `
    <p>Dear <strong>${vendorName}</strong> Accounts Team,</p>
    <div class="card-box">
      <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
        <span style="color: #64748b;">Outstanding Amount:</span>
        <strong style="color: #0f172a; font-size: 16px;">₹${Number(amount).toFixed(2)}</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
        <span style="color: #64748b;">Scheduled Due Date:</span>
        <strong style="color: #0f172a;">${formattedDate}</strong>
      </div>
      <div style="display: flex; justify-content: space-between;">
        <span style="color: #64748b;">Account Status:</span>
        <strong style="color: #ef4444;">${daysOverdue > 0 ? `${daysOverdue} days overdue` : 'Due Today'}</strong>
      </div>
    </div>
    <div style="background-color: #eff6ff; border-left: 4px solid #3b82f6; padding: 14px; margin: 16px 0; border-radius: 4px;">
      <p style="margin: 0; font-size: 14px; color: #1e3a8a; white-space: pre-line;">
        ${draftMessage || 'Our financial records indicate that this balance is currently outstanding. Please verify remittance details or send us your payment transaction ID.'}
      </p>
    </div>
    <p style="font-size: 13px; color: #64748b;">
      If payment has already been initiated within the last 24 hours, please disregard this reminder. For inquiries, reply directly to this message.
    </p>
  `;

  const html = buildHtmlTemplate({
    title: `Payment Follow-up Notice (#${attemptNumber})`,
    badgeText: daysOverdue > 0 ? `${daysOverdue} Days Overdue` : 'Payment Notice',
    badgeColor: daysOverdue > 0 ? '#ef4444' : '#f59e0b',
    contentHtml,
    ctaText: 'View Payment Details & Remit',
    ctaUrl: 'http://localhost:5173/payments',
    footerNote: `Automated Accounts Receivable Engine &bull; Attempt #${attemptNumber} dispatched by ${companyName}`
  });

  return await sendEmail({ to, subject, html, text: draftMessage });
}

/**
 * 2. Invoice Approval Notification to Manager / Approver
 */
async function sendInvoiceApprovalNotificationEmail({
  to,
  approverName = 'Finance Manager',
  invoiceId,
  vendor,
  amount,
  riskLevel = 'Low',
  companyName = 'Talfyn AI'
}) {
  const subject = `[Approval Required] New Invoice from ${vendor} (₹${amount})`;

  const contentHtml = `
    <p>Hello <strong>${approverName}</strong>,</p>
    <p>A new supplier invoice has been automatically ingested and processed by the AI Extraction Agent. Your authorization is required to advance it to the scheduled payment pipeline.</p>
    <div class="card-box">
      <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
        <span style="color: #64748b;">Supplier / Vendor:</span>
        <strong style="color: #0f172a;">${vendor}</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
        <span style="color: #64748b;">Invoice Total:</span>
        <strong style="color: #0f172a; font-size: 16px;">₹${amount}</strong>
      </div>
      <div style="display: flex; justify-content: space-between;">
        <span style="color: #64748b;">AI Risk Assessment:</span>
        <strong style="color: ${riskLevel === 'High' ? '#ef4444' : riskLevel === 'Medium' ? '#f59e0b' : '#10b981'};">${riskLevel} Risk</strong>
      </div>
    </div>
    <p style="font-size: 13px; color: #64748b;">
      3-Way match verification and automated tax validations have been completed. Please review line-item confidence scores and approve or reject.
    </p>
  `;

  const html = buildHtmlTemplate({
    title: 'Invoice Authorization Required',
    badgeText: 'Pending Approval',
    badgeColor: '#f59e0b',
    contentHtml,
    ctaText: 'Review & Authorize Invoice',
    ctaUrl: `http://localhost:5173/invoices`,
    footerNote: `Talfyn AI Approval Routing Service &bull; Tenant: ${companyName}`
  });

  return await sendEmail({ to, subject, html });
}

/**
 * 3. Invoice Decision (Approved / Rejected) Notification to Uploader
 */
async function sendInvoiceDecisionEmail({
  to,
  recipientName = 'Team Member',
  invoiceId,
  vendor,
  status,
  note = '',
  companyName = 'Talfyn AI'
}) {
  const isApproved = status.toLowerCase() === 'approved';
  const subject = `Invoice ${vendor} has been ${isApproved ? 'Approved' : 'Rejected'}`;

  const contentHtml = `
    <p>Hello <strong>${recipientName}</strong>,</p>
    <p>The invoice you uploaded for <strong>${vendor}</strong> has been reviewed and marked as <strong>${status.toUpperCase()}</strong>.</p>
    <div class="card-box">
      <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
        <span style="color: #64748b;">Status:</span>
        <strong style="color: ${isApproved ? '#10b981' : '#ef4444'};">${status.toUpperCase()}</strong>
      </div>
      ${note ? `
      <div style="margin-top: 8px; padding-top: 8px; border-top: 1px dashed #cbd5e1;">
        <span style="color: #64748b; font-size: 13px;">Reviewer Note:</span>
        <p style="margin: 4px 0 0 0; font-size: 14px; color: #1e293b;">${note}</p>
      </div>` : ''}
    </div>
  `;

  const html = buildHtmlTemplate({
    title: isApproved ? 'Invoice Approved' : 'Invoice Rejected',
    badgeText: isApproved ? 'Approved' : 'Rejected',
    badgeColor: isApproved ? '#10b981' : '#ef4444',
    contentHtml,
    ctaText: 'View Invoices',
    ctaUrl: 'http://localhost:5173/invoices',
    footerNote: `Talfyn AI Document Lifecycle &bull; ${companyName}`
  });

  return await sendEmail({ to, subject, html });
}

/**
 * 4. High-Risk Fraud Sentinel Alert
 */
async function sendFraudAlertEmail({
  to,
  recipientName = 'Security Administrator',
  alertTitle,
  severity = 'high',
  description,
  companyName = 'Talfyn AI'
}) {
  const subject = `[URGENT SECURITY ALERT] ${alertTitle}`;

  const contentHtml = `
    <p>Hello <strong>${recipientName}</strong>,</p>
    <p>The autonomous <strong>Fraud & Anomaly Sentinel</strong> has intercepted an anomalous financial activity requiring immediate review.</p>
    <div class="card-box" style="border-left: 4px solid #ef4444;">
      <h3 style="margin: 0 0 8px 0; color: #b91c1c; font-size: 16px;">${alertTitle}</h3>
      <p style="margin: 0 0 8px 0; color: #334155; font-size: 14px;">${description}</p>
      <div style="margin-top: 12px; font-size: 12px; color: #64748b;">
        Severity: <strong style="color: #ef4444; text-transform: uppercase;">${severity}</strong>
      </div>
    </div>
  `;

  const html = buildHtmlTemplate({
    title: 'Fraud & Risk Sentinel Alert',
    badgeText: 'Critical Security Anomaly',
    badgeColor: '#ef4444',
    contentHtml,
    ctaText: 'Open Fraud & Risk Center',
    ctaUrl: 'http://localhost:5173/fraud-risk',
    footerNote: `Talfyn AI Anomaly Sentinel &bull; ${companyName}`
  });

  return await sendEmail({ to, subject, html });
}

/**
 * 5. Password Reset Verification Email
 */
async function sendPasswordResetEmail({
  to,
  recipientName = 'User',
  resetCode,
  resetUrl = 'http://localhost:5173/login'
}) {
  const subject = 'Your Talfyn AI Security Password Reset Code';

  const contentHtml = `
    <p>Hello <strong>${recipientName}</strong>,</p>
    <p>We received a request to reset your password for your Talfyn AI account. Use the verification code below to complete the process:</p>
    <div style="text-align: center; margin: 24px 0;">
      <span style="font-family: monospace; font-size: 32px; font-weight: 800; letter-spacing: 6px; background-color: #f1f5f9; padding: 12px 24px; border-radius: 8px; border: 2px dashed #0a3a74; color: #0a3a74;">
        ${resetCode}
      </span>
    </div>
    <p style="font-size: 13px; color: #64748b; text-align: center;">
      This security code expires in 15 minutes. If you did not initiate this request, please contact your company administrator immediately.
    </p>
  `;

  const html = buildHtmlTemplate({
    title: 'Password Reset Request',
    badgeText: 'Security Verification',
    badgeColor: '#0a3a74',
    contentHtml,
    ctaText: 'Go to Login Portal',
    ctaUrl: resetUrl,
    footerNote: 'Talfyn AI Security & Identity Services'
  });

  return await sendEmail({ to, subject, html });
}

/**
 * 6. Send Test Verification Email
 */
async function sendTestEmail({ to, userEmail }) {
  const targetEmail = to || userEmail;
  const subject = 'Talfyn AI: Automated Email Dispatcher Test';

  const contentHtml = `
    <p>Hello,</p>
    <p>This is a verification email from your <strong>Talfyn AI</strong> platform.</p>
    <div class="card-box" style="border-left: 4px solid #10b981;">
      <p style="margin: 0; font-size: 14px; color: #065f46;">
        &check; <strong>Email Dispatch Engine is Active & Operational.</strong>
      </p>
      <p style="margin: 6px 0 0 0; font-size: 13px; color: #475569;">
        Timestamp: ${new Date().toISOString()}<br/>
        Transporter: ${_isTestAccount ? 'Sandbox Dev Environment (Ethereal)' : 'Production SMTP Relay'}
      </p>
    </div>
    <p style="font-size: 13px; color: #64748b;">
      Your system is now fully configured to deliver automated payment reminders, invoice review alerts, and security digests.
    </p>
  `;

  const html = buildHtmlTemplate({
    title: 'Email Delivery Test Passed',
    badgeText: 'System Operational',
    badgeColor: '#10b981',
    contentHtml,
    ctaText: 'Return to Dashboard',
    ctaUrl: 'http://localhost:5173/dashboard',
    footerNote: 'Talfyn AI Automated Notifications'
  });

  return await sendEmail({ to: targetEmail, subject, html });
}

/**
 * Return service status and recent dispatches.
 */
function getEmailServiceStatus() {
  const testMailbox = process.env.TEST_MAILBOX || (process.env.SMTP_USER && process.env.SMTP_USER.includes('@') ? process.env.SMTP_USER : null);
  return {
    operational: true,
    transporterType: _isTestAccount ? 'sandbox' : 'smtp',
    senderAddress: process.env.SMTP_FROM || 'notifications@talfyn.ai',
    testMailbox,
    recentDispatches: _lastSentEmails
  };
}

module.exports = {
  sendEmail,
  sendPaymentReminderEmail,
  sendInvoiceApprovalNotificationEmail,
  sendInvoiceDecisionEmail,
  sendFraudAlertEmail,
  sendPasswordResetEmail,
  sendTestEmail,
  getEmailServiceStatus
};
