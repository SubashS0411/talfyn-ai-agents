const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const outDir = path.join(__dirname, 'docs', 'screenshots');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function capture() {
  console.log('--- Step 1: Starting Backend & Frontend ---');
  
  const backend = spawn('node', ['backend/server.js'], { stdio: 'pipe' });
  const frontend = spawn('npx', ['vite', 'preview', '--port', '5173', '--strictPort'], {
    cwd: path.join(__dirname, 'frontend'),
    stdio: 'pipe',
    shell: true
  });

  await sleep(4000);

  console.log('--- Step 2: Launching Browser & Taking Screenshots ---');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.5
  });
  const page = await context.newPage();

  try {
    // 1. Landing Page
    console.log('Capturing Landing Page...');
    await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
    await sleep(1500);
    await page.screenshot({ path: path.join(outDir, '01_landing.png') });

    // 2. Login Page
    console.log('Capturing Login...');
    await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle' });
    await sleep(1000);
    await page.screenshot({ path: path.join(outDir, '02_login.png') });

    // Login as Admin
    await page.fill('input[type="email"]', 'admin@acmecorp.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await sleep(2500);

    // 3. Operational Dashboard
    console.log('Capturing Dashboard...');
    await page.goto('http://localhost:5173/dashboard', { waitUntil: 'networkidle' });
    await sleep(2000);
    await page.screenshot({ path: path.join(outDir, '03_dashboard.png') });

    // 4. Invoices
    console.log('Capturing Invoices...');
    await page.goto('http://localhost:5173/invoices', { waitUntil: 'networkidle' });
    await sleep(2000);
    await page.screenshot({ path: path.join(outDir, '04_invoices.png') });

    // 5. Bank Reconciliation
    console.log('Capturing Bank Reconciliation...');
    await page.goto('http://localhost:5173/bank-reconciliation', { waitUntil: 'networkidle' });
    await sleep(2000);
    await page.screenshot({ path: path.join(outDir, '05_bank_reconciliation.png') });

    // 6. Fraud & Risk Alerts
    console.log('Capturing Fraud Risk...');
    await page.goto('http://localhost:5173/fraud-risk', { waitUntil: 'networkidle' });
    await sleep(2000);
    await page.screenshot({ path: path.join(outDir, '06_fraud_risk.png') });

    // 7. Approvals Queue
    console.log('Capturing Approvals...');
    await page.goto('http://localhost:5173/approvals', { waitUntil: 'networkidle' });
    await sleep(2000);
    await page.screenshot({ path: path.join(outDir, '07_approvals.png') });

    // 8. Expense Management
    console.log('Capturing Expenses...');
    await page.goto('http://localhost:5173/expenses', { waitUntil: 'networkidle' });
    await sleep(2000);
    await page.screenshot({ path: path.join(outDir, '08_expenses.png') });

    // 9. Financial Reports
    console.log('Capturing Reports...');
    await page.goto('http://localhost:5173/reports', { waitUntil: 'networkidle' });
    await sleep(2000);
    await page.screenshot({ path: path.join(outDir, '09_reports.png') });

    // 10. Immutable Audit Trail
    console.log('Capturing Audit Trail...');
    await page.goto('http://localhost:5173/audit', { waitUntil: 'networkidle' });
    await sleep(2000);
    await page.screenshot({ path: path.join(outDir, '10_audit_trail.png') });

    // 11. Super Admin Fleet Management
    console.log('Logging in as Super Admin...');
    await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle' });
    await page.fill('input[type="email"]', 'superadmin@talfyn.ai');
    await page.fill('input[type="password"]', 'admin123');
    await page.click('button[type="submit"]');
    await sleep(2500);

    // 12. Super Admin Agent Fleet
    console.log('Capturing Admin Agents...');
    await page.goto('http://localhost:5173/admin/agents', { waitUntil: 'networkidle' });
    await sleep(2000);
    await page.screenshot({ path: path.join(outDir, '11_admin_agents.png') });

    // 13. Super Admin System Health
    console.log('Capturing System Health...');
    await page.goto('http://localhost:5173/admin/system-health', { waitUntil: 'networkidle' });
    await sleep(2000);
    await page.screenshot({ path: path.join(outDir, '12_system_health.png') });

    console.log('Successfully captured all 12 screenshots to docs/screenshots/');
  } catch (err) {
    console.error('Error during capture:', err);
  } finally {
    await browser.close();
    backend.kill();
    frontend.kill();
    process.exit(0);
  }
}

capture();
