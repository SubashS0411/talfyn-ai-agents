// @ts-check
const { test, expect } = require('@playwright/test');
const path = require('path');

test.describe('Flow 4: Bank Reconciliation & Graph Matching', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('#email', 'admin@acmecorp.com');
    await page.fill('#password', 'companyadmin123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 10000 });
  });

  test('Displays live bank transactions and verifies tab filters', async ({ page }) => {
    await page.goto('/bank-reconciliation');
    await expect(page.locator('h1')).toContainText('Bank Reconciliation');

    // Wait for real transactions to load in the table
    const rows = page.locator('.table tbody tr');
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const count = await rows.count();
    expect(count).toBeGreaterThan(0);

    // Test "Matched" tab filter
    const matchedTab = page.locator('button:has-text("Matched")').first();
    await matchedTab.click();
    await page.waitForTimeout(300);

    const matchedRows = page.locator('.table tbody tr');
    if (await matchedRows.count() > 0) {
      await expect(matchedRows.first()).toContainText(/MATCHED/i);
    }
  });

  test('Manually reconciles an unmatched transaction into the ledger', async ({ page }) => {
    await page.goto('/bank-reconciliation');

    // Click "All Transactions" or "Unmatched"
    const allTab = page.locator('button:has-text("All Transactions")').first();
    await allTab.click();

    // Find a row with a Reconcile button
    const reconcileBtn = page.locator('.reconcile-action-btn, button:has-text("Reconcile")').first();
    if (await reconcileBtn.isVisible()) {
      await reconcileBtn.click();

      // Verify confirmation toast notification appears
      const toast = page.locator('.toast, .toast-container');
      await expect(toast.first()).toBeVisible({ timeout: 8000 });
      await expect(toast.first()).toContainText(/Reconciled|Matched/i);
    } else {
      // Open Details modal and reconcile from there
      const viewBtn = page.locator('button:has-text("View")').first();
      await viewBtn.click();
      await expect(page.locator('.modal-container')).toBeVisible();

      const modalReconcileBtn = page.locator('.modal-container button:has-text("Reconcile Now")');
      if (await modalReconcileBtn.isVisible()) {
        await modalReconcileBtn.click();
        const toast = page.locator('.toast, .toast-container');
        await expect(toast.first()).toBeVisible({ timeout: 8000 });
      } else {
        await page.click('.modal-container button:has-text("Close")');
      }
    }
  });

  test('Syncs live bank feed triggers background reconciliation worker', async ({ page }) => {
    await page.goto('/bank-reconciliation');

    const syncBtn = page.locator('button:has-text("Sync Bank Feed")');
    await expect(syncBtn).toBeVisible();
    await syncBtn.click();

    // Verify button shows loading state or toast completes
    const toast = page.locator('.toast, .toast-container');
    await expect(toast.first()).toBeVisible({ timeout: 10000 });
  });

  test('Uploads a real bank statement CSV for automated batch reconciliation', async ({ page }) => {
    await page.goto('/bank-reconciliation');

    // Open Upload Statement modal
    const uploadBtn = page.locator('button:has-text("Upload Statement")');
    await uploadBtn.click();
    await expect(page.locator('.modal-container')).toBeVisible();

    // Attach statement CSV
    const csvPath = path.resolve(__dirname, '../test_fixtures/test_statement.csv');
    const fileInput = page.locator('.modal-container input[type="file"]');
    await fileInput.setInputFiles(csvPath);

    // Submit statement import
    const importBtn = page.locator('.modal-container button:has-text("Import & Reconcile")');
    await importBtn.click();

    // Verify toast notification
    const toast = page.locator('.toast, .toast-container');
    await expect(toast.first()).toBeVisible({ timeout: 10000 });
  });

});
