'use strict';

const axios = require('axios');
const { ingestInvoiceAttachment } = require('./invoiceIngestService');

const MAILPIT_API_URL = process.env.MAILPIT_API_URL || 'http://127.0.0.1:8025';
const processedMessageIds = new Set();
let _pollerInterval = null;

/**
 * Poll Mailpit's REST API for inbound emails with invoice attachments.
 * Ingests any new invoice attachments into the system automatically.
 *
 * @returns {Promise<Array<Object>>} Ingested invoices
 */
async function checkMailpitInbox() {
  const ingestedInvoices = [];

  try {
    const listRes = await axios.get(`${MAILPIT_API_URL}/api/v1/messages`, { timeout: 4000 });
    const messages = listRes.data?.messages || [];

    if (messages.length === 0) {
      return ingestedInvoices;
    }

    for (const msg of messages) {
      // Avoid processing the same email multiple times
      if (processedMessageIds.has(msg.ID)) {
        continue;
      }

      // Check if message has attachments
      if (msg.Attachments && msg.Attachments > 0) {
        try {
          // Fetch full message details
          const detailRes = await axios.get(`${MAILPIT_API_URL}/api/v1/message/${msg.ID}`, { timeout: 4000 });
          const detail = detailRes.data;
          const attachments = detail?.Attachments || [];

          for (const att of attachments) {
            const fileName = att.FileName || 'attachment.pdf';
            const lowerName = fileName.toLowerCase();

            // Filter for invoice-like attachments (PDF or images)
            if (lowerName.endsWith('.pdf') || lowerName.endsWith('.png') || lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) {
              // Fetch raw attachment binary
              const partRes = await axios.get(`${MAILPIT_API_URL}/api/v1/message/${msg.ID}/part/${att.PartID}`, {
                responseType: 'arraybuffer',
                timeout: 6000
              });

              const buffer = Buffer.from(partRes.data);
              const fromAddress = msg.From?.Address || 'vendor@example.com';
              const toAddress = (msg.To && msg.To[0]?.Address) || 'invoices@acmecorp.com';
              const subject = msg.Subject || 'Inbound Invoice';

              const invoice = await ingestInvoiceAttachment({
                buffer,
                fileName,
                source: 'email',
                from: fromAddress,
                to: toAddress,
                subject,
                messageId: msg.ID
              });

              ingestedInvoices.push(invoice);
            }
          }

          // Mark message as processed
          processedMessageIds.add(msg.ID);

        } catch (msgErr) {
          console.warn(`[emailIntake] Error processing Mailpit message ${msg.ID}:`, msgErr.message);
        }
      } else {
        // Mark messages without attachments as processed so we don't inspect them repeatedly
        processedMessageIds.add(msg.ID);
      }
    }

  } catch (err) {
    // Non-fatal if Mailpit is momentarily busy
    if (err.code !== 'ECONNREFUSED') {
      console.warn('[emailIntake] Mailpit poll note:', err.message);
    }
  }

  return ingestedInvoices;
}

/**
 * Start background email intake poller.
 */
function startEmailIntakePoller(intervalMs = 15000) {
  if (_pollerInterval) return;

  console.log(`[emailIntake] Background email intake poller started (polling ${MAILPIT_API_URL} every ${intervalMs / 1000}s)`);
  _pollerInterval = setInterval(async () => {
    try {
      const newInvoices = await checkMailpitInbox();
      if (newInvoices.length > 0) {
        console.log(`[emailIntake] Ingested ${newInvoices.length} invoice(s) from inbound email feed.`);
      }
    } catch (e) {
      // Handled silently
    }
  }, intervalMs);
}

/**
 * Stop background email intake poller.
 */
function stopEmailIntakePoller() {
  if (_pollerInterval) {
    clearInterval(_pollerInterval);
    _pollerInterval = null;
    console.log('[emailIntake] Background email intake poller stopped');
  }
}

module.exports = {
  checkMailpitInbox,
  startEmailIntakePoller,
  stopEmailIntakePoller,
  processedMessageIds
};
