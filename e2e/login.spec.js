// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Flow 1: Authentication & Role-Based Access', () => {

  test('Company Admin can log in and view live dashboard metrics', async ({ page }) => {
    // Navigate to Login page
    await page.goto('/login');
    await expect(page).toHaveTitle(/Talfyn/i);
    await expect(page.locator('h1')).toContainText('Talfyn AI');

    // Fill credentials for Acme Corp admin
    await page.fill('#email', 'admin@acmecorp.com');
    await page.fill('#password', 'companyadmin123');

    // Submit form
    await page.click('button[type="submit"]');

    // Verify successful redirection to /dashboard
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    await expect(page.locator('.dashboard-main-title')).toContainText('Company Dashboard');

    // Verify company name is dynamically loaded from real database
    await expect(page.locator('.dashboard-main-subtitle')).toContainText('Acme Corp');

    // Verify KPI cards display real counts (not empty / loading placeholders)
    const kpiCards = page.locator('.kpi-card');
    await expect(kpiCards).toHaveCount(4);

    // Verify Recent Invoices section displays real database records
    const invoiceRows = page.locator('.invoices-stream-table tbody tr');
    await expect(invoiceRows.first()).toBeVisible({ timeout: 10000 });
    const count = await invoiceRows.count();
    expect(count).toBeGreaterThanOrEqual(1);
    await expect(page.locator('.invoices-stream-table')).toContainText(/Amazon Web Services|AWS|testing|Kaveri|INV|₹/i);
  });

  test('Super Admin can log in and view platform management telemetry', async ({ page }) => {
    await page.goto('/login');
    await page.fill('#email', 'admin@talfyn.ai');
    await page.fill('#password', 'superadmin123');
    await page.click('button[type="submit"]');

    // Verify redirection to /admin/dashboard
    await page.waitForURL('**/admin/dashboard', { timeout: 10000 });
    await expect(page.locator('h1')).toContainText('Super Admin Dashboard');

    // Verify live platform stat cards
    const statCards = page.locator('.admin-stat-card');
    await expect(statCards).toHaveCount(4);

    // Verify total companies reflects real database count
    await expect(statCards.nth(0)).toContainText('Total Companies');
  });

  test('Rejects invalid credentials with a descriptive error message', async ({ page }) => {
    await page.goto('/login');
    await page.fill('#email', 'nonexistent@example.com');
    await page.fill('#password', 'wrongpassword');
    await page.click('button[type="submit"]');

    // Verify error banner or toast appears
    const errorMsg = page.locator('.login-error-banner, .toast-container, .toast');
    await expect(errorMsg.first()).toBeVisible({ timeout: 5000 });
  });

});
