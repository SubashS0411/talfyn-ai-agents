'use strict';

/**
 * test_all_agents.js
 *
 * Consolidated test runner for Talfyn AI:
 * Runs all 6 AI Agent test suites and the Central Orchestrator test suite,
 * aggregates results, and displays a unified execution matrix.
 */

const { fork } = require('child_process');
const path = require('path');

const testSuites = [
  { name: 'Agent 1: Invoice Processing Agent', script: 'test_invoice_agent_mock.js' },
  { name: 'Agent 2: Expense Management Agent', script: 'test_expense_agent_mock.js' },
  { name: 'Agent 3: Bank Reconciliation Agent', script: 'test_bank_recon_agent_mock.js' },
  { name: 'Agent 4: Payment Follow-up Agent', script: 'test_payment_agent_mock.js' },
  { name: 'Agent 5: Fraud Investigation Agent', script: 'test_fraud_agent_mock.js' },
  { name: 'Agent 6: Financial Reporting Agent', script: 'test_reporting_agent_mock.js' },
  { name: 'Central Orchestrator & Task Graph', script: 'test_orchestrator_mock.js' },
  { name: 'Infrastructure: Neo4j Knowledge Graph', script: 'test_neo4j_integration.js' }
];

function runScript(scriptPath) {
  return new Promise((resolve) => {
    const startTime = Date.now();
    const child = fork(scriptPath, [], {
      cwd: __dirname,
      stdio: 'inherit'
    });

    child.on('close', (code) => {
      const duration = ((Date.now() - startTime) / 1000).toFixed(2);
      resolve({ code, duration });
    });

    child.on('error', (err) => {
      resolve({ code: 1, duration: 0, error: err.message });
    });
  });
}

async function main() {
  console.log('\n╔═════════════════════════════════════════════════════════════════════════════╗');
  console.log('║               TALFYN AI — COMPLETE AI AGENT & ORCHESTRATOR SUITE            ║');
  console.log('╚═════════════════════════════════════════════════════════════════════════════╝\n');

  const results = [];
  const overallStart = Date.now();

  for (const suite of testSuites) {
    console.log(`\n>>> EXECUTING SUITE: ${suite.name} (${suite.script})`);
    console.log('-----------------------------------------------------------------------------');
    const fullPath = path.join(__dirname, suite.script);
    const { code, duration, error } = await runScript(fullPath);
    const passed = code === 0;

    results.push({
      name: suite.name,
      script: suite.script,
      passed,
      duration: `${duration}s`,
      error
    });
  }

  const totalDuration = ((Date.now() - overallStart) / 1000).toFixed(2);
  const totalPassed = results.filter(r => r.passed).length;

  console.log('\n\n╔═════════════════════════════════════════════════════════════════════════════╗');
  console.log('║                            EXECUTION SUMMARY MATRIX                         ║');
  console.log('╠══════════════════════════════════════════════╦══════════════╦══════════════╣');
  console.log('║ Test Suite                                   ║ Status       ║ Duration     ║');
  console.log('╠══════════════════════════════════════════════╬══════════════╬══════════════╣');

  for (const r of results) {
    const status = r.passed ? '✅ PASSED ' : '❌ FAILED ';
    const paddedName = r.name.padEnd(44);
    const paddedDuration = r.duration.padStart(12);
    console.log(`║ ${paddedName} ║ ${status}   ║ ${paddedDuration} ║`);
  }

  console.log('╚══════════════════════════════════════════════╩══════════════╩══════════════╝');
  console.log(`\nTotal Suites: ${results.length} | Passed: ${totalPassed} | Failed: ${results.length - totalPassed} | Elapsed Time: ${totalDuration}s\n`);

  if (totalPassed === results.length) {
    console.log('🎉 ALL AI AGENTS AND ORCHESTRATOR PASSED VERIFICATION WITH 100% SUCCESS!\n');
    process.exit(0);
  } else {
    console.error('❌ SOME TEST SUITES FAILED. PLEASE REVIEW LOGS ABOVE.\n');
    process.exit(1);
  }
}

main();
