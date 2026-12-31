// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Flow 5: Live Data Audit Across All Application Pages', () => {

  test('Company Portal: Every demo page loads authentic database records', async ({ page }) => {
    // Login as Company Admin
    await page.goto('/login');
    await page.fill('#email', 'admin@acmecorp.com');
    await page.fill('#password', 'companyadmin123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 10000 });

    const pagesToCheck = [
      { url: '/dashboard', title: 'Company Dashboard', textCheck: 'Acme Corp' },
      { url: '/invoices', title: 'Invoices', textCheck: 'Amazon Web Services' },
      { url: '/expenses', title: 'Expenses', textCheck: 'Travel' },
      { url: '/benefits-utilized', title: 'Benefits Utilized', textCheck: 'Benefits' },
      { url: '/bank-reconciliation', title: 'Bank Reconciliation', textCheck: 'AMAZON WEB SERVICES' },
      { url: '/payments', title: 'Payments', textCheck: 'Dell Technologies' },
      { url: '/fraud-risk', title: 'Fraud & Risk Control', textCheck: 'Micr0s0ft' },
      { url: '/reports', title: 'Financial Reports', textCheck: 'Accounts Payable' },
      { url: '/approvals', title: 'Approvals', textCheck: 'Amazon Web Services' },
      { url: '/documents', title: 'Document', textCheck: 'Contract' },
      { url: '/knowledge', title: 'Policy', textCheck: 'Meals' },
      { url: '/integrations', title: 'Integrations', textCheck: 'QuickBooks' },
      { url: '/team', title: 'Team', textCheck: 'Alex Vance' },
      { url: '/audit', title: 'Audit', textCheck: 'Invoice Agent' },
      { url: '/settings', title: 'Settings', textCheck: 'admin@acmecorp.com' },
      { url: '/inbox', title: 'Inbox', textCheck: 'Review' }
    ];

    for (const p of pagesToCheck) {
      await page.goto(p.url);
      await page.waitForLoadState('networkidle');
      // Verify page loaded without hard error
      await expect(page.locator('body')).not.toContainText('Could not connect to backend telemetry services');
      // Verify relevant live data text is present
      await expect(page.locator('body')).toContainText(new RegExp(p.textCheck, 'i'));
    }
  });

  test('Super Admin Portal: Platform pages load authentic multi-tenant telemetry', async ({ page }) => {
    await page.goto('/login');
    await page.fill('#email', 'admin@talfyn.ai');
    await page.fill('#password', 'superadmin123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/admin/dashboard', { timeout: 10000 });

    const adminPagesToCheck = [
      { url: '/admin/dashboard', textCheck: 'Super Admin Dashboard' },
      { url: '/admin/companies', textCheck: 'Acme Corp' },
      { url: '/admin/users', textCheck: 'admin@talfyn.ai' },
      { url: '/admin/agents', textCheck: 'Invoice OCR Agent' },
      { url: '/admin/ai-activity', textCheck: 'Invoice Extraction' },
      { url: '/admin/knowledge', textCheck: 'GST' },
      { url: '/admin/integrations', textCheck: 'QuickBooks' },
      { url: '/admin/plans', textCheck: 'Starter Tier' },
      { url: '/admin/system-health', textCheck: 'Operational' },
      { url: '/admin/audit-logs', textCheck: 'invoiceAgent' },
      { url: '/admin/support', textCheck: 'TIK-8901' },
      { url: '/admin/settings', textCheck: 'Maintenance Mode' }
    ];

    for (const p of adminPagesToCheck) {
      await page.goto(p.url);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('body')).toContainText(new RegExp(p.textCheck, 'i'));
    }
  });

});
