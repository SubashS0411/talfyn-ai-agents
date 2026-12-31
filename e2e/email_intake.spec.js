// @ts-check
const { test, expect } = require('@playwright/test');
const nodemailer = require('../backend/node_modules/nodemailer');
const path = require('path');

test.describe('Flow 6: Email Intake & Mailpit Reminder Delivery', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('#email', 'admin@acmecorp.com');
    await page.fill('#password', 'companyadmin123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 10000 });
  });

  test('An emailed invoice shows up in the Invoice list via Mailpit inbound path', async ({ page }) => {
    const timestamp = Date.now();
    const vendorEmail = `billing-${timestamp}@enterprisecloud.io`;
    const emailSubject = `Invoice #INV-${timestamp} for Enterprise Cloud Compute`;
    const attachmentFileName = `enterprise_cloud_${timestamp}.pdf`;
    const testPdfPath = path.resolve(__dirname, '../test_fixtures/test_invoice.pdf');

    // 1. Send email with invoice attachment to Mailpit SMTP (port 1025)
    const transporter = nodemailer.createTransport({
      host: '127.0.0.1',
      port: 1025,
      secure: false,
      ignoreTLS: true
    });

    const sendResult = await transporter.sendMail({
      from: vendorEmail,
      to: 'invoices@acmecorp.com',
      subject: emailSubject,
      text: 'Please find attached invoice for payment processing.',
      attachments: [
        {
          filename: attachmentFileName,
          path: testPdfPath
        }
      ]
    });
    expect(sendResult.messageId).toBeTruthy();

    // 2. Navigate to /invoices page
    await page.goto('/invoices');
    await expect(page.locator('.page-title')).toContainText('Invoices');

    // 3. Click "Sync Inbound Email" button to trigger immediate intake
    const syncEmailBtn = page.locator('button:has-text("Sync Inbound Email")');
    await expect(syncEmailBtn).toBeVisible();
    await syncEmailBtn.click();

    // 4. Verify toast notification appears confirming sync
    const toast = page.locator('.toast, .toast-container');
    await expect(toast.first()).toBeVisible({ timeout: 10000 });

    // 5. Verify the emailed invoice appears in the live invoice list
    const firstRow = page.locator('table tbody tr').first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    // Verify "Emailed" badge is rendered on the inbound invoice row
    const emailBadge = firstRow.locator('text=Emailed');
    await expect(emailBadge).toBeVisible();

    // 6. Click into the emailed invoice to open split-screen reviewer
    await firstRow.click();
    await page.waitForURL(/\/invoices\/[a-f0-9]+/, { timeout: 10000 });

    // 7. Verify split-screen review loads the live emailed document and extracted data
    await expect(page.locator('.page-title')).toContainText('Review Invoice');
    await expect(page.locator('.review-split-view')).toBeVisible();
    await expect(page.locator('.document-viewer')).toBeVisible();
    await expect(page.locator('.extracted-data-panel')).toBeVisible();
  });

  test('Emailed invoice tasks appear in the unified Inbox queue', async ({ page }) => {
    await page.goto('/inbox');
    await expect(page.locator('.page-title')).toContainText('Inbox & Tasks');

    // Click Sync Inbound Email in Inbox
    const syncBtn = page.locator('button:has-text("Sync Inbound Email")');
    await expect(syncBtn).toBeVisible();
    await syncBtn.click();

    // Verify task cards exist
    const taskCards = page.locator('.task-card');
    await expect(taskCards.first()).toBeVisible({ timeout: 10000 });
    const count = await taskCards.count();
    expect(count).toBeGreaterThan(0);

    // Verify task card details are present
    const firstTask = taskCards.first();
    await expect(firstTask.locator('.task-title')).toBeVisible();
    await expect(firstTask.locator('button:has-text("Review Task")')).toBeVisible();
  });

  test('Sends automated vendor payment reminder emails through Mailpit', async ({ page, request }) => {
    // Record current Mailpit message count before dispatching
    const beforeRes = await request.get('http://127.0.0.1:8025/api/v1/messages');
    expect(beforeRes.ok()).toBeTruthy();
    const beforeData = await beforeRes.json();
    const initialCount = beforeData.total || 0;

    // Navigate to Payments page
    await page.goto('/payments');
    await expect(page.locator('h1')).toContainText('Payments');

    // Find first payment card and click "Follow Up"
    const followUpBtn = page.locator('.payment-card button:has-text("Follow Up")').first();
    await expect(followUpBtn).toBeVisible({ timeout: 10000 });
    await followUpBtn.click();

    // Verify modal opens
    const modal = page.locator('.modal-content');
    await expect(modal).toBeVisible();

    // Fill custom reminder note
    const testVendorEmail = `test-accounts-${Date.now()}@corporatepartner.com`;
    const emailInput = modal.locator('input[type="email"]');
    await emailInput.fill(testVendorEmail);

    const noteTextarea = modal.locator('textarea');
    await noteTextarea.fill('Urgent notice: Scheduled net-30 corporate disbursement pending confirmation.');

    // Click "Send Reminder" button
    const sendReminderBtn = modal.locator('button:has-text("Send Reminder")');
    await sendReminderBtn.click();

    // Verify toast confirmation
    const toast = page.locator('.toast, .toast-container');
    await expect(toast.first()).toBeVisible({ timeout: 10000 });
    await expect(toast.first()).toContainText(/Reminder/i);

    // Verify via Mailpit REST API that the reminder email was received
    await page.waitForTimeout(1000); // Allow brief delivery time
    const afterRes = await request.get('http://127.0.0.1:8025/api/v1/messages');
    expect(afterRes.ok()).toBeTruthy();
    const afterData = await afterRes.json();
    expect(afterData.total).toBeGreaterThan(initialCount);

    const latestEmail = afterData.messages[0];
    expect(latestEmail.Subject).toContain('Payment Reminder');
    expect(latestEmail.To[0].Address).toBe(testVendorEmail);
  });

});
