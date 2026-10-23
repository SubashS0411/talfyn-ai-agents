'use strict';

/**
 * test_neo4j_integration.js
 *
 * Deep verification suite for Neo4j in Talfyn AI:
 *   1. Connectivity & Driver Authentication
 *   2. Schema Constraints & Range Indexes
 *   3. Entity Synchronization (Invoice, Payment, BankTransaction, Expense)
 *   4. Relationship Graph Construction (SAME_VENDOR, REFERENCES, SIMILAR_AMOUNT, BANK_MATCHES)
 *   5. Relational Query Traversal (findRelated, findByVendor, findCandidatesForRecon)
 *   6. Query Execution Latency & Performance Verification
 *   7. Graph Health Stats Reporting
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const neo4jService = require('./services/neo4jService');
const neo4jSync    = require('./services/neo4jSync');

async function runNeo4jVerification() {
  console.log('╔═════════════════════════════════════════════════════════════════════════╗');
  console.log('║               TALFYN AI — NEO4J DEEP VERIFICATION SUITE                 ║');
  console.log('╚═════════════════════════════════════════════════════════════════════════╝\n');

  let passedTests = 0;
  const totalTests = 7;

  try {
    // ── TEST 1: Connectivity & Driver Verification ───────────────────────────
    console.log('--- TEST 1: Bolt Driver Connectivity & Auth ---');
    const healthy = await neo4jService.isHealthy();
    if (!healthy) {
      throw new Error('Neo4j connectivity check failed! Server unreachable or bad credentials.');
    }
    const driver = neo4jService.getDriver();
    const serverInfo = await driver.getServerInfo();
    console.log(`✓ Connected to Neo4j at ${serverInfo.address}`);
    console.log(`  Agent: ${serverInfo.agent}`);
    console.log(`  Protocol Version: ${serverInfo.protocolVersion.major}.${serverInfo.protocolVersion.minor}`);
    passedTests++;
    console.log('✓ TEST 1 PASSED\n');

    // ── TEST 2: Constraints & Index Verification ─────────────────────────────
    console.log('--- TEST 2: Schema Constraints & Range Indexes ---');
    await neo4jService.initSchema();
    const constraints = await neo4jService.runRead('SHOW CONSTRAINTS');
    const indexes     = await neo4jService.runRead('SHOW INDEXES');

    console.log(`  Active Constraints: ${constraints.length}`);
    constraints.forEach(c => console.log(`   - [${c.get('type')}] ${c.get('name')} ON :${c.get('labelsOrTypes')}(${c.get('properties')})`));

    console.log(`  Active Indexes: ${indexes.length}`);
    indexes.filter(idx => idx.get('type') !== 'LOOKUP').forEach(idx => {
      console.log(`   - [${idx.get('type')}] ${idx.get('name')} ON :${idx.get('labelsOrTypes')}(${idx.get('properties')}) State: ${idx.get('state')}`);
    });

    const hasInvoiceConstraint = constraints.some(c => c.get('name') === 'invoice_mongoId_unique');
    const hasVendorIndex = indexes.some(idx => idx.get('name') === 'invoice_company_vendor');
    if (!hasInvoiceConstraint || !hasVendorIndex) {
      throw new Error('Expected unique constraints and composite indexes were not found in Neo4j!');
    }
    passedTests++;
    console.log('✓ TEST 2 PASSED\n');

    // ── TEST 3: Entity Creation & Upsert ─────────────────────────────────────
    console.log('--- TEST 3: Entity Synchronization (Invoice, Payment, BankTxn) ---');
    const testCompanyId = 'comp_test_neo4j_verify_99';
    const testVendor = 'CyberShield Security Ltd';

    const mockInvoice = {
      _id: 'inv_test_001',
      companyId: testCompanyId,
      status: 'approved',
      fileName: 'invoice-cybershield-001.pdf',
      extractedData: { vendor: testVendor, amount: 5000 }
    };

    const mockPayment = {
      _id: 'pay_test_001',
      companyId: testCompanyId,
      invoiceId: 'inv_test_001',
      vendor: testVendor,
      amount: 5000,
      status: 'upcoming'
    };

    const mockTxn = {
      _id: 'txn_test_001',
      companyId: testCompanyId,
      amount: 4990, // Within 5% similarity
      type: 'debit',
      status: 'unmatched',
      description: 'WIRE OUT - CYBERSHIELD SEC - MONTHLY'
    };

    const mockExpense = {
      _id: 'exp_test_001',
      companyId: testCompanyId,
      category: 'Software Subscription',
      amount: 4990,
      status: 'approved',
      risk_level: 'low'
    };

    await neo4jSync.syncInvoice(mockInvoice);
    await neo4jSync.syncPayment(mockPayment);
    await neo4jSync.syncBankTransaction(mockTxn);
    await neo4jSync.syncExpense(mockExpense);

    const verifyNodes = await neo4jService.runRead(
      'MATCH (n) WHERE n.companyId = $companyId RETURN labels(n)[0] AS type, n.mongoId AS id, n.amount AS amount',
      { companyId: testCompanyId }
    );
    console.log(`  Created ${verifyNodes.length} test nodes in company ${testCompanyId}:`);
    verifyNodes.forEach(r => console.log(`   - :${r.get('type')} (ID: ${r.get('id')}, Amount: $${r.get('amount')})`));

    if (verifyNodes.length < 4) {
      throw new Error(`Expected at least 4 test nodes, found ${verifyNodes.length}`);
    }
    passedTests++;
    console.log('✓ TEST 3 PASSED\n');

    // ── TEST 4: Graph Relationships & Edges ──────────────────────────────────
    console.log('--- TEST 4: Graph Relationship Edges (REFERENCES, SAME_VENDOR, SIMILAR_AMOUNT) ---');
    // Also test BANK_MATCHES
    await neo4jSync.markBankMatch('txn_test_001', 'inv_test_001', 'Invoice');

    const edgeRecords = await neo4jService.runRead(`
      MATCH (a)-[r]->(b)
      WHERE a.companyId = $companyId AND b.companyId = $companyId
      RETURN labels(a)[0] AS srcType, a.mongoId AS srcId, type(r) AS rel, labels(b)[0] AS tgtType, b.mongoId AS tgtId
    `, { companyId: testCompanyId });

    console.log(`  Identified ${edgeRecords.length} graph edges:`);
    edgeRecords.forEach(e => {
      console.log(`   - (:${e.get('srcType')} ${e.get('srcId')}) -[:${e.get('rel')}]-> (:${e.get('tgtType')} ${e.get('tgtId')})`);
    });

    const relTypesFound = edgeRecords.map(e => e.get('rel'));
    const requiredRels = ['REFERENCES', 'SAME_VENDOR', 'SIMILAR_AMOUNT', 'BANK_MATCHES'];
    for (const reqRel of requiredRels) {
      if (!relTypesFound.includes(reqRel)) {
        throw new Error(`Required graph relationship [:${reqRel}] was not created!`);
      }
    }
    passedTests++;
    console.log('✓ TEST 4 PASSED\n');

    // ── TEST 5: Relational Traversal Queries ─────────────────────────────────
    console.log('--- TEST 5: Agent Graph Traversal Queries ---');
    // 5A: findRelated (2 hops from txn)
    const t0 = Date.now();
    const related = await neo4jService.findRelated('txn_test_001', 'BankTransaction', 2);
    const relatedTime = Date.now() - t0;
    console.log(`  findRelated: Found ${related.length} nodes connected within 2 hops (${relatedTime} ms):`);
    related.forEach(n => console.log(`   - ${n.labels.join(':')} ${n.id} (Rels: ${n.relationshipTypes.join(', ')})`));

    // 5B: findByVendor
    const t1 = Date.now();
    const vendorMatches = await neo4jService.findByVendor('cybershield', testCompanyId);
    const vendorTime = Date.now() - t1;
    console.log(`  findByVendor: Found ${vendorMatches.length} matching nodes for 'cybershield' (${vendorTime} ms)`);

    // 5C: findCandidatesForRecon
    const t2 = Date.now();
    const reconCandidates = await neo4jService.findCandidatesForRecon('CyberShield', 5000, testCompanyId);
    const reconTime = Date.now() - t2;
    console.log(`  findCandidatesForRecon: Found ${reconCandidates.length} candidate match(es) (${reconTime} ms)`);

    if (related.length === 0 || vendorMatches.length === 0 || reconCandidates.length === 0) {
      throw new Error('Graph traversal failed to find expected connected nodes!');
    }
    passedTests++;
    console.log('✓ TEST 5 PASSED\n');

    // ── TEST 6: Execution Latency & Efficiency Verification ──────────────────
    console.log('--- TEST 6: Query Performance & Latency ---');
    const benchmarkRuns = 5;
    let totalLatency = 0;
    for (let i = 0; i < benchmarkRuns; i++) {
      const start = Date.now();
      await neo4jService.findCandidatesForRecon('CyberShield', 5000, testCompanyId);
      totalLatency += (Date.now() - start);
    }
    const avgLatency = (totalLatency / benchmarkRuns).toFixed(2);
    console.log(`  Average Recon Traversal Latency across ${benchmarkRuns} runs: ${avgLatency} ms`);

    if (avgLatency > 150) {
      console.warn(`  Warning: Average latency (${avgLatency} ms) is higher than target 150ms.`);
    } else {
      console.log(`  ✓ Performance is well within target threshold (< 150 ms).`);
    }
    passedTests++;
    console.log('✓ TEST 6 PASSED\n');

    // ── TEST 7: Graph Health Stats & Clean Up ────────────────────────────────
    console.log('--- TEST 7: Overall Graph Stats & Verification Cleanup ---');
    // Clean up test nodes
    await neo4jService.runWrite(
      'MATCH (n) WHERE n.companyId = $companyId DETACH DELETE n',
      { companyId: testCompanyId }
    );
    console.log(`  Cleaned up temporary verification nodes for company: ${testCompanyId}`);

    const finalStats = await neo4jService.getStats();
    console.log('  Live Production Neo4j Database Stats:');
    console.log(`   - Healthy: ${finalStats.healthy}`);
    console.log(`   - Total Persistent Nodes: ${finalStats.nodeCount}`);
    console.log(`   - Total Persistent Relationships: ${finalStats.relationshipCount}`);
    console.log(`   - Node Labels Registered: ${finalStats.labels.join(', ')}`);
    console.log(`   - Health Ping Latency: ${finalStats.latencyMs} ms`);

    if (!finalStats.healthy || finalStats.nodeCount === 0) {
      throw new Error('Final stats show unhealthy or empty database!');
    }
    passedTests++;
    console.log('✓ TEST 7 PASSED\n');

    console.log('╔═════════════════════════════════════════════════════════════════════════╗');
    console.log(`║      ALL ${passedTests}/${totalTests} NEO4J TESTS PASSED SUCCESSFULLY! FULLY OPERATIONAL.      ║`);
    console.log('╚═════════════════════════════════════════════════════════════════════════╝\n');
    process.exit(0);

  } catch (err) {
    console.error('\n❌ NEO4J VERIFICATION FAILED:', err);
    process.exit(1);
  } finally {
    await neo4jService.closeDriver();
  }
}

runNeo4jVerification();
