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
 *   NEO4J_URI      bolt://neo4j:7687
 *   NEO4J_USER     neo4j
 *   NEO4J_PASSWORD  <from .env>
 *
 * IMPORTANT: neo4j-driver uses a connection pool internally; always reuse the
 * single driver instance exported here. Call closeDriver() only at process exit.
 */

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
        maxConnectionPoolSize: 20,
        connectionTimeout:     10_000,   // 10 s
        connectionAcquisitionTimeout: 15_000
      }
    );
  }
  return _driver;
}

/**
 * Run a single Cypher read query and return the raw records array.
 *
 * @param {string}  cypher - Cypher query string
 * @param {Object}  params - Named parameters map
 * @returns {Promise<import('neo4j-driver').Record[]>}
 */
async function runRead(cypher, params = {}) {
  const session = getDriver().session({ defaultAccessMode: neo4j.session.READ });
  try {
    const result = await session.run(cypher, params);
    return result.records;
  } finally {
    await session.close();
  }
}

/**
 * Run a single Cypher write query and return the summary.
 *
 * @param {string}  cypher
 * @param {Object}  params
 * @returns {Promise<import('neo4j-driver').ResultSummary>}
 */
async function runWrite(cypher, params = {}) {
  const session = getDriver().session({ defaultAccessMode: neo4j.session.WRITE });
  try {
    const result = await session.run(cypher, params);
    return result.summary;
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
 * Returns an array of plain objects { id, labels, properties, relationshipType }.
 *
 * @param {string}   nodeId      - The `mongoId` property stored on Neo4j nodes
 * @param {string}   nodeLabel   - 'Invoice' | 'Payment' | 'BankTransaction' | 'Expense'
 * @param {number}   [depth=2]
 * @returns {Promise<Object[]>}
 */
async function findRelated(nodeId, nodeLabel, depth = 2) {
  const cypher = `
    MATCH path = (n:${nodeLabel} { mongoId: $mongoId })-[r*1..${depth}]-(related)
    RETURN related, [rel in relationships(path) | type(rel)] AS relTypes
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
 * Used by the Bank Recon Agent to find vendor-based matches.
 *
 * @param {string} vendor
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
async function findByVendor(vendor, companyId) {
  const cypher = `
    MATCH (n)
    WHERE toLower(n.vendor) CONTAINS toLower($vendor)
      AND n.companyId = $companyId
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
  const cypher = `
    MATCH (n)
    WHERE n.companyId = $companyId
      AND (
        (n:Invoice AND n.status IN ['approved', 'needs_review']) OR
        (n:Payment AND n.status IN ['upcoming', 'due', 'overdue'])
      )
      AND (
        ($vendor IS NOT NULL AND $vendor <> '' AND toLower(n.vendor) CONTAINS toLower($vendor))
        OR (toFloat(n.amount) >= $low AND toFloat(n.amount) <= $high)
      )
    RETURN n, labels(n) AS labels
    LIMIT 25
  `;
  const low  = (amount || 0) * 0.9;
  const high = (amount || 0) * 1.1;
  const records = await runRead(cypher, { vendor: vendor || '', companyId, low, high });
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
  closeDriver,
  findRelated,
  findByVendor,
  findCandidatesForRecon
};

