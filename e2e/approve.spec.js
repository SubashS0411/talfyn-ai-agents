// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Flow 3: Human-in-the-Loop Approvals Workflow', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('#email', 'admin@acmecorp.com');
    await page.fill('#password', 'companyadmin123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 10000 });
  });

  test('Approves a pending financial request with an audit note from the central approvals queue', async ({ page }) => {
    // Navigate to Approvals page
    await page.goto('/approvals');
    await expect(page.locator('h1')).toContainText('Approvals');

    // Switch to Pending tab to see active items
    const pendingTab = page.locator('button:has-text("Pending")').first();
    await pendingTab.click();

    // Verify pending cards exist
    const pendingCards = page.locator('.approval-card.pending');
    await expect(pendingCards.first()).toBeVisible({ timeout: 10000 });
    const countBefore = await pendingCards.count();
    expect(countBefore).toBeGreaterThan(0);

    const firstCard = pendingCards.first();
    const cardTitle = await firstCard.locator('.approval-title').textContent();

    // Click Approve on the first pending card
    const approveBtn = firstCard.locator('button:has-text("Approve")');
    await approveBtn.click();

    // Verify Decision Modal opens
    const modal = page.locator('.modal-content');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText(/Confirm Approval/i);

    // Enter audit decision note
    const noteArea = modal.locator('textarea');
    await noteArea.fill('Verified and approved for corporate disbursement by Alex Vance.');

    // Click Confirm Approval
    const confirmBtn = modal.locator('button:has-text("Confirm Approval")');
    await confirmBtn.click();

    // Verify toast alert
    const toast = page.locator('.toast, .toast-container');
    await expect(toast.first()).toBeVisible({ timeout: 8000 });

    // Wait for modal to fully close
    await expect(page.locator('.modal-content')).not.toBeVisible({ timeout: 10000 });

    // Switch to "Approved" tab and verify the approved item appears there
    const approvedTab = page.locator('button:has-text("Approved")').first();
    await approvedTab.click();

    const approvedCards = page.locator('.approval-card');
    await expect(approvedCards.first()).toBeVisible();
    if (cardTitle) {
      await expect(page.locator('.approvals-list')).toContainText(cardTitle.trim());
    }
  });

  test('Approves an invoice directly from the Invoice Review split-screen viewer', async ({ page }) => {
    await page.goto('/invoices');
    
    // Find an invoice that is pending approval
    const pendingInvoiceRow = page.locator('table tbody tr:has-text("Pending Approval")').first();
    if (await pendingInvoiceRow.isVisible()) {
      await pendingInvoiceRow.click();
      await page.waitForURL(/\/invoices\/[a-f0-9]+/, { timeout: 10000 });

      // Click "Approve & Process"
      const approveBtn = page.locator('button:has-text("Approve & Process")');
      if (await approveBtn.isEnabled()) {
        await approveBtn.click();
        // Redirects back to /invoices on success
        await page.waitForURL('**/invoices', { timeout: 10000 });
      }
    }
  });

});
