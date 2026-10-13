'use strict';

/**
 * Financial Reporting Agent
 *
 * Entry point: runReportingAgent(dateRange, options)
 *
 * Pipeline:
 *   1. AGGREGATE: Computes counts/sums/trends across Invoices, Expenses,
 *      Reconciliations, Payments, and Fraud Alerts via aggregateMetrics.js.
 *   2. CONSISTENCY AUDIT: Detects cross-collection contradictions (orphan invoice
 *      references, phantom reconciliation targets, completed disputed payments).
 *   3. NARRATIVE SYNTHESIS: Uses local Qwen LLM (services/llmService.js) to generate
 *      a clear executive narrative of the period's performance (not a raw number dump).
 *   4. DECIDE & ESCALATE:
 *      - If inconsistencies are found: Flags report as unreliable (isReliable: false,
 *        status: 'flagged'), halts auto-publishing, and escalates to human review
 *        via Approval model.
 *      - If clean: Publishes report (isReliable: true, status: 'published').
 *   5. PERSIST: Saves report to Report model.
 *   6. AUDIT: Records complete generation trail and findings in AuditLog.
 */

const Report          = require('../../models/Report');
const Approval        = require('../../models/Approval');
const Company         = require('../../models/Company');
const User            = require('../../models/User');
const llmService      = require('../../services/llmService');
const { aggregateMetrics } = require('./aggregateMetrics');
const { logStep }     = require('../../services/auditService');

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Escalate unreliable report to human review.
 */
async function escalateToHuman(report, inconsistencies) {
  const assignee = await User.findOne({
    company_id: String(report.companyId),
    role:       { $in: ['Manager', 'Admin', 'Finance Manager'] },
    status:     'active'
  });
  const fallbackUser = assignee || await User.findOne({ company_id: String(report.companyId) });

  const summaryReasons = inconsistencies.map(i => `• [${i.type}] ${i.description}`).join('\n');

  return await Approval.create({
    companyId:        report.companyId,
    requestedBy:      fallbackUser?._id,
    assignedTo:       assignee?._id || undefined,
    entityType:       'Report',
    entityId:         report._id,
    title:            `Financial Report Discrepancy Flag: ${report.period.label}`,
    amount:           report.metrics.cashFlow.totalOutflow || 0,
    risk_level:       'high',
    aiRecommendation: 'Review flagged ledger inconsistencies and correct orphan/mismatched records before publishing.',
    reason:           `Data integrity audit failed with ${inconsistencies.length} discrepancy issue(s):\n${summaryReasons}`
  });
}

/**
 * Generate executive natural-language financial narrative using Qwen LLM.
 * Falls back to deterministic summary if Ollama is unavailable.
 */
async function synthesizeReportSummary(companyName, period, metrics, inconsistencies) {
  const hasInconsistencies = inconsistencies.length > 0;

  const prompt = `
You are the Chief Financial Officer AI for "${companyName}".
Generate a concise, professional executive financial summary for the period "${period.label}".

Financial Metrics:
- Total Inflow (Deposits): $${metrics.cashFlow.totalInflow}
- Approved AP Invoices: $${metrics.invoices.approvedAmount} (${metrics.invoices.count} total invoices)
- Operating Expenses: $${metrics.expenses.totalAmount} across ${metrics.expenses.categories.length} categories
  Top Expense Drivers: ${metrics.expenses.categories.slice(0, 3).map(c => `${c.category}: $${c.amount}`).join(', ') || 'None'}
- Net Cash Flow: $${metrics.cashFlow.netCashFlow}
- Bank Reconciliation Match Rate: ${metrics.bankRecon.matchRate}% (${metrics.bankRecon.matchedCount}/${metrics.bankRecon.count} matched)
- Outstanding / Overdue Payments: ${metrics.payments.overdueCount} ($${metrics.payments.totalAmount} total)
- Active Fraud Alerts: ${metrics.fraudAlerts.openCount} (High Risk: ${metrics.fraudAlerts.highRiskCount})
- Data Integrity Discrepancies: ${inconsistencies.length} issues found ${hasInconsistencies ? `(${inconsistencies.map(i => i.type).join(', ')})` : ''}

Requirements:
- 2 short paragraphs (under 130 words total).
- Highlight key cash flow health and top expense drivers.
- If discrepancies exist, explicitly add a prominent warning stating that the report is flagged for review.
- Output clean text without markdown code blocks.
`;

  try {
    const aiSummary = await llmService.generate(prompt);
    if (aiSummary && aiSummary.trim().length > 30) {
      return aiSummary.trim();
    }
  } catch (err) {
    console.warn('[reportingAgent] LLM generation failed, using deterministic template:', err.message);
  }

  // Deterministic Fallback Template
  const topCat = metrics.expenses.categories[0] ? `${metrics.expenses.categories[0].category} ($${metrics.expenses.categories[0].amount})` : 'general operations';
  let narrative = `During ${period.label}, total cash outflow amounted to $${metrics.cashFlow.totalOutflow}, comprising $${metrics.invoices.approvedAmount} in approved AP invoices and $${metrics.expenses.totalAmount} in departmental expenses, led primarily by ${topCat}. Bank reconciliation completed at a ${metrics.bankRecon.matchRate}% match rate across ${metrics.bankRecon.count} transactions, with ${metrics.payments.overdueCount} overdue payment obligations currently tracked.`;

  if (hasInconsistencies) {
    narrative += `\n\n⚠️ DATA INTEGRITY WARNING: The system detected ${inconsistencies.length} data inconsistency issue(s) across source collections (e.g. ${inconsistencies[0].type}). This report has been flagged as unverified and escalated for human finance audit before publication.`;
  }

  return narrative;
}

// ─── Main Agent Function ──────────────────────────────────────────────────────

/**
 * Run the Financial Reporting Agent.
 *
 * @param {Object} [dateRange]           - Optional { startDate, endDate, label }
 * @param {Object} [options]
 * @param {string} [options.companyId]   - Tenant Company ID
 * @param {string} [options.triggeredBy] - Optional User ID
 * @returns {Promise<Object>}            - { report, isReliable, status, summary, inconsistencies }
 */
async function runReportingAgent(dateRange = {}, options = {}) {
  let { companyId, triggeredBy } = options;

  // Resolve Company
  if (!companyId) {
    const comp = await Company.findOne();
    companyId = comp?._id;
  }
  if (!companyId) throw new Error('Company ID is required to generate financial report.');

  const company = await Company.findById(companyId);
  const companyName = company?.name || 'Talfyn AI';

  const auditEntries = [];

  // ── STEP 1: LOAD & AGGREGATE METRICS + CONSISTENCY AUDIT ───────────────────
  const { period, metrics, inconsistencies } = await aggregateMetrics(companyId, dateRange);

  const aggLog = await logStep({
    agent:      'reportingAgent',
    action:     'AGGREGATE_METRICS',
    companyId,
    entityType: 'Report',
    input:      { period, inconsistencyCount: inconsistencies.length },
    reasoning:  `Aggregated multi-source metrics across 5 collections for period ${period.label}. Found ${inconsistencies.length} cross-collection discrepancy issue(s).`,
    decision:   inconsistencies.length > 0 ? 'flagged' : 'approved',
    metadata:   { metricsSummary: { outflow: metrics.cashFlow.totalOutflow, reconRate: metrics.bankRecon.matchRate } }
  });
  if (aggLog) auditEntries.push(aggLog);

  // ── STEP 2: SYNTHESIZE NATURAL-LANGUAGE EXECUTIVE NARRATIVE ────────────────
  const aiSummary = await synthesizeReportSummary(companyName, period, metrics, inconsistencies);

  const isReliable = inconsistencies.length === 0;
  const status     = isReliable ? 'published' : 'flagged';

  // ── STEP 3: PERSIST REPORT DOCUMENT ────────────────────────────────────────
  const report = new Report({
    companyId,
    period,
    metrics,
    aiSummary,
    inconsistencies,
    isReliable,
    status,
    generatedBy: triggeredBy || 'reportingAgent'
  });

  await report.save();

  // ── STEP 4: DECIDE & ESCALATE ──────────────────────────────────────────────
  let approvalRecord = null;
  if (!isReliable) {
    // Escalate to human review: Flag as unreliable, do not auto-publish
    approvalRecord = await escalateToHuman(report, inconsistencies);

    const escLog = await logStep({
      agent:      'reportingAgent',
      action:     'ESCALATE',
      companyId,
      entityType: 'Report',
      entityId:   report._id,
      reasoning:  `Financial report flagged as unreliable due to ${inconsistencies.length} ledger discrepancy issue(s). Escalated to human review queue (Approval ID: ${approvalRecord._id}).`,
      decision:   'escalated',
      metadata:   { inconsistencies, approvalId: approvalRecord._id }
    });
    if (escLog) auditEntries.push(escLog);

  } else {
    // Clean Report Published
    const pubLog = await logStep({
      agent:      'reportingAgent',
      action:     'REPORT_GENERATED',
      companyId,
      entityType: 'Report',
      entityId:   report._id,
      reasoning:  `Published reliable executive financial report for period ${period.label}. Net cash flow: $${metrics.cashFlow.netCashFlow}.`,
      decision:   'approved',
      metadata:   { reportId: report._id }
    });
    if (pubLog) auditEntries.push(pubLog);
  }

  return {
    report,
    isReliable,
    status,
    summary:         aiSummary,
    inconsistencies,
    approvalId:      approvalRecord?._id || null,
    auditEntries
  };
}

module.exports = {
  runReportingAgent,
  synthesizeReportSummary
};
