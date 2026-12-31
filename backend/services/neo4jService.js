'use strict';

/**
 * services/neo4jService.js
 *
 * Bolt driver connection and helper query functions for Neo4j.
 * Used by:
 *   - agents/bankReconAgent/traceRelatedRecords.js  (relationship traversal)
 *   - agents/fraudAgent/gatherEvidence.js           (graph evidence gathering)
 *   - services/neo4jSync.js                         (node/relationship upserts)
 *
 * Configuration (from env vars — same ones docker-compose.yml injects):
 *   NEO4J_URI       bolt://localhost:7687
 *   NEO4J_USER      neo4j
 *   NEO4J_PASSWORD  <from .env>
 *
 * IMPORTANT: neo4j-driver uses a connection pool internally; always reuse the
 * single driver instance exported here. Call closeDriver() only at process exit.
 */

const path = require('path');
if (!process.env.NEO4J_PASSWORD) {
  require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
}

const neo4j = require('neo4j-driver');

const NEO4J_URI      = process.env.NEO4J_URI      || 'bolt://localhost:7687';
const NEO4J_USER     = process.env.NEO4J_USER     || 'neo4j';
const NEO4J_PASSWORD = process.env.NEO4J_PASSWORD || 'password';

// Singleton driver — created once, reused across all requests
let _driver = null;

function getDriver() {
  if (!_driver) {
    _driver = neo4j.driver(
      NEO4J_URI,
      neo4j.auth.basic(NEO4J_USER, NEO4J_PASSWORD),
      {
        maxConnectionPoolSize:        50,
        connectionTimeout:            10_000,   // 10 s
        connectionAcquisitionTimeout: 15_000,
        maxTransactionRetryTime:      15_000
      }
    );
  }
  return _driver;
}

/**
 * Run a single Cypher read query and return the raw records array.
 * Uses managed transactions (executeRead) for automatic retries and routing.
 *
 * @param {string}  cypher - Cypher query string
 * @param {Object}  params - Named parameters map
 * @returns {Promise<import('neo4j-driver').Record[]>}
 */
async function runRead(cypher, params = {}) {
  const session = getDriver().session({ defaultAccessMode: neo4j.session.READ });
  try {
    return await session.executeRead(async (tx) => {
      const result = await tx.run(cypher, params);
      return result.records;
    });
  } finally {
    await session.close();
  }
}

/**
 * Run a single Cypher write query and return the summary.
 * Uses managed transactions (executeWrite) for automatic retries and rollback safety.
 *
 * @param {string}  cypher
 * @param {Object}  params
 * @returns {Promise<import('neo4j-driver').ResultSummary>}
 */
async function runWrite(cypher, params = {}) {
  const session = getDriver().session({ defaultAccessMode: neo4j.session.WRITE });
  try {
    return await session.executeWrite(async (tx) => {
      const result = await tx.run(cypher, params);
      return result.summary;
    });
  } finally {
    await session.close();
  }
}

/**
 * Health check — returns true if the Neo4j server is reachable.
 * @returns {Promise<boolean>}
 */
async function isHealthy() {
  try {
    await getDriver().verifyConnectivity();
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns comprehensive Neo4j graph stats (health, node/rel counts, latency).
 * @returns {Promise<Object>}
 */
async function getStats() {
  const healthy = await isHealthy();
  if (!healthy) {
    return { healthy: false, nodeCount: 0, relationshipCount: 0, labels: [], latencyMs: null };
  }
  const start = Date.now();
  try {
    const [nodeRecords, relRecords, labelRecords] = await Promise.all([
      runRead('MATCH (n) RETURN count(n) AS nodeCount'),
      runRead('MATCH ()-[r]->() RETURN count(r) AS relCount'),
      runRead('CALL db.labels() YIELD label RETURN collect(label) AS labels')
    ]);
    const latencyMs = Date.now() - start;
    const nodeCount = nodeRecords[0]?.get('nodeCount')?.toNumber() || 0;
    const relationshipCount = relRecords[0]?.get('relCount')?.toNumber() || 0;
    const labels = labelRecords[0]?.get('labels') || [];

    return {
      healthy: true,
      latencyMs,
      nodeCount,
      relationshipCount,
      labels
    };
  } catch (err) {
    return { healthy: false, error: err.message };
  }
}

/**
 * Initialize Neo4j schema: unique constraints and performant B-tree indexes.
 */
async function initSchema() {
  const statements = [
    // Unique constraints (automatically index mongoId)
    'CREATE CONSTRAINT invoice_mongoId_unique IF NOT EXISTS FOR (n:Invoice) REQUIRE n.mongoId IS UNIQUE',
    'CREATE CONSTRAINT payment_mongoId_unique IF NOT EXISTS FOR (n:Payment) REQUIRE n.mongoId IS UNIQUE',
    'CREATE CONSTRAINT bank_txn_mongoId_unique IF NOT EXISTS FOR (n:BankTransaction) REQUIRE n.mongoId IS UNIQUE',
    'CREATE CONSTRAINT expense_mongoId_unique IF NOT EXISTS FOR (n:Expense) REQUIRE n.mongoId IS UNIQUE',

    // Composite indexes for company tenant isolation and vendor lookup
    'CREATE INDEX invoice_company_vendor IF NOT EXISTS FOR (n:Invoice) ON (n.companyId, n.vendor)',
    'CREATE INDEX payment_company_vendor IF NOT EXISTS FOR (n:Payment) ON (n.companyId, n.vendor)',
    'CREATE INDEX bank_txn_company IF NOT EXISTS FOR (n:BankTransaction) ON (n.companyId)',
    'CREATE INDEX expense_company IF NOT EXISTS FOR (n:Expense) ON (n.companyId)',

    // Numeric indexes for fast range matching
    'CREATE INDEX invoice_amount IF NOT EXISTS FOR (n:Invoice) ON (n.amount)',
    'CREATE INDEX payment_amount IF NOT EXISTS FOR (n:Payment) ON (n.amount)',
    'CREATE INDEX bank_txn_amount IF NOT EXISTS FOR (n:BankTransaction) ON (n.amount)',
    'CREATE INDEX expense_amount IF NOT EXISTS FOR (n:Expense) ON (n.amount)'
  ];

  for (const stmt of statements) {
    try {
      await runWrite(stmt);
    } catch (err) {
      console.warn('[neo4jService] Schema init notice:', err.message);
    }
  }
}

/**
 * Close the driver (call on process exit or graceful shutdown).
 */
async function closeDriver() {
  if (_driver) {
    await _driver.close();
    _driver = null;
  }
}

// ─── Convenience wrappers used by agents ─────────────────────────────────────

/**
 * Find all nodes connected to a given node within `depth` hops.
 * Returns an array of plain objects { id, labels, properties, relationshipTypes }.
 *
 * @param {string}   nodeId      - The `mongoId` property stored on Neo4j nodes
 * @param {string}   nodeLabel   - 'Invoice' | 'Payment' | 'BankTransaction' | 'Expense'
 * @param {number}   [depth=2]
 * @returns {Promise<Object[]>}
 */
async function findRelated(nodeId, nodeLabel, depth = 2) {
  const allowedLabels = ['Invoice', 'Payment', 'BankTransaction', 'Expense'];
  const safeLabel = allowedLabels.includes(nodeLabel) ? nodeLabel : 'BankTransaction';
  const safeDepth = Math.min(Math.max(1, parseInt(depth, 10) || 2), 3);

  const cypher = `
    MATCH path = (n:${safeLabel} { mongoId: $mongoId })-[r*1..${safeDepth}]-(related)
    RETURN DISTINCT related, [rel in relationships(path) | type(rel)] AS relTypes
    LIMIT 50
  `;
  const records = await runRead(cypher, { mongoId: nodeId });

  return records.map(rec => {
    const node     = rec.get('related');
    const relTypes = rec.get('relTypes');
    return {
      id:               node.properties.mongoId,
      labels:           node.labels,
      properties:       Object.fromEntries(
                          Object.entries(node.properties).map(([k, v]) => [k, neo4j.isInt(v) ? v.toNumber() : v])
                        ),
      relationshipTypes: relTypes
    };
  });
}

/**
 * Find nodes with the same vendor name (case-insensitive).
 * Used by the Bank Recon Agent and Fraud Agent to find vendor-based matches.
 *
 * @param {string} vendor
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
async function findByVendor(vendor, companyId) {
  if (!vendor || !companyId) return [];
  const cypher = `
    MATCH (n)
    WHERE (n:Invoice OR n:Payment OR n:BankTransaction OR n:Expense)
      AND n.companyId = $companyId
      AND toLower(coalesce(n.vendor, '')) CONTAINS toLower($vendor)
    RETURN n
    LIMIT 20
  `;
  const records = await runRead(cypher, { vendor, companyId });

  return records.map(rec => {
    const node = rec.get('n');
    return {
      id:         node.properties.mongoId,
      labels:     node.labels,
      properties: Object.fromEntries(
                    Object.entries(node.properties).map(([k, v]) => [k, neo4j.isInt(v) ? v.toNumber() : v])
                  )
    };
  });
}

/**
 * Find candidates for reconciliation based on vendor and amount similarity.
 *
 * @param {string} vendor
 * @param {number} amount
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
async function findCandidatesForRecon(vendor, amount, companyId) {
  const low  = Number((amount || 0) * 0.9);
  const high = Number((amount || 0) * 1.1);
  const vendorClean = (vendor || '').trim();

  const cypher = `
    MATCH (n)
    WHERE (n:Invoice OR n:Payment)
      AND n.companyId = $companyId
      AND (
        (n:Invoice AND n.status IN ['approved', 'needs_review']) OR
        (n:Payment AND n.status IN ['upcoming', 'due', 'overdue'])
      )
      AND (
        ($vendor <> '' AND toLower(coalesce(n.vendor, '')) CONTAINS toLower($vendor))
        OR (n.amount >= $low AND n.amount <= $high)
      )
    RETURN n, labels(n) AS labels
    LIMIT 25
  `;
  const records = await runRead(cypher, { vendor: vendorClean, companyId, low, high });
  return records.map(rec => {
    const node = rec.get('n');
    return {
      id: node.properties.mongoId,
      labels: rec.get('labels'),
      properties: Object.fromEntries(
        Object.entries(node.properties).map(([k, v]) => [k, neo4j.isInt(v) ? v.toNumber() : v])
      )
    };
  });
}

module.exports = {
  getDriver,
  runRead,
  runWrite,
  isHealthy,
  getStats,
  initSchema,
  closeDriver,
  findRelated,
  findByVendor,
  findCandidatesForRecon
};
