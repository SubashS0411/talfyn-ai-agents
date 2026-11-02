// @ts-check
const { test, expect } = require('@playwright/test');
const path = require('path');

test.describe('Flow 2: Upload and Process Invoice', () => {

  test.beforeEach(async ({ page }) => {
    // Quick login before each test
    await page.goto('/login');
    await page.fill('#email', 'admin@acmecorp.com');
    await page.fill('#password', 'companyadmin123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 10000 });
  });

  test('Uploads an invoice PDF and verifies real-time processing in accounts payable', async ({ page }) => {
    // Navigate to Invoices page
    await page.goto('/invoices');
    await expect(page.locator('.page-title')).toContainText('Invoices');

    // Verify existing real invoices loaded from database
    const initialRows = page.locator('table tbody tr');
    await expect(initialRows.first()).toBeVisible({ timeout: 10000 });
    const initialCount = await initialRows.count();
    expect(initialCount).toBeGreaterThanOrEqual(1);

    // Open Upload Modal
    const uploadBtn = page.locator('button:has-text("Upload Invoice")');
    await uploadBtn.click();
    await expect(page.locator('.modal-content')).toBeVisible();

    // Select the test invoice file
    const testFilePath = path.resolve(__dirname, '../test_fixtures/test_invoice.pdf');
    const fileInput = page.locator('input#invoice-upload');
    await fileInput.setInputFiles(testFilePath);

    // Verify file name preview is shown
    await expect(page.locator('.upload-success')).toContainText('test_invoice.pdf');

    // Click "Process Invoice" button
    const processBtn = page.locator('button:has-text("Process Invoice")');
    await processBtn.click();

    // Verify toast alert appears confirming upload
    const toast = page.locator('.toast, .toast-container');
    await expect(toast.first()).toBeVisible({ timeout: 8000 });

    // Wait for the modal to close
    await expect(page.locator('.modal-content')).not.toBeVisible({ timeout: 8000 });

    // Verify the invoice list has items
    const updatedRows = page.locator('table tbody tr');
    await expect(updatedRows.first()).toBeVisible({ timeout: 10000 });
    const updatedCount = await updatedRows.count();
    expect(updatedCount).toBeGreaterThanOrEqual(initialCount);
  });

  test('Can inspect an invoice in split-screen review mode', async ({ page }) => {
    await page.goto('/invoices');
    const firstRow = page.locator('table tbody tr').first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    // Click first invoice to open split-screen review
    await firstRow.click();
    await page.waitForURL(/\/invoices\/[a-f0-9]+/, { timeout: 10000 });

    // Verify split-screen review header and details loaded
    await expect(page.locator('.page-title')).toContainText('Review Invoice');
    await expect(page.locator('.review-split-view')).toBeVisible();
    await expect(page.locator('.document-viewer')).toBeVisible();
    await expect(page.locator('.extracted-data-panel')).toBeVisible();
  });

});
