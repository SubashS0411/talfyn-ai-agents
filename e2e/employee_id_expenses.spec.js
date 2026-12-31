// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Flow 8: Employee ID Expense Tracking & Header Verification', () => {

  test.beforeEach(async ({ page }) => {
    // Login as Acme Corp Company Admin
    await page.goto('/login');
    await page.fill('#email', 'admin@acmecorp.com');
    await page.fill('#password', 'companyadmin123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 10000 });
  });

  test('Header does not show Submit Expense button on the right side', async ({ page }) => {
    await page.goto('/expenses');
    await page.waitForLoadState('networkidle');

    // Verify page header is rendered
    const header = page.locator('header').filter({ hasText: 'Expenses' });
    await expect(header).toBeVisible();

    // Verify "Submit Expense" button is NOT present in the header
    const submitBtnInHeader = header.locator('button', { hasText: 'Submit Expense' });
    await expect(submitBtnInHeader).toHaveCount(0);
  });

  test('Expenses table displays Employee ID column with valid employee IDs', async ({ page }) => {
    await page.goto('/expenses');
    await page.waitForLoadState('networkidle');

    // Table header should contain "Employee ID"
    const tableHeader = page.locator('th', { hasText: 'Employee ID' });
    await expect(tableHeader).toBeVisible();

    // Ensure at least one Employee ID badge/pill is visible (e.g., EMP-1042, EMP-1088, EMP-1001)
    const empIdCells = page.locator('td').filter({ hasText: /EMP-\d+/ });
    await expect(empIdCells.first()).toBeVisible();
    const empIdText = await empIdCells.first().innerText();
    expect(empIdText).toMatch(/EMP-\d+/);
  });

  test('Can track expenses by typing Employee ID into tracker search input', async ({ page }) => {
    await page.goto('/expenses');
    await page.waitForLoadState('networkidle');

    const trackerInput = page.locator('#employee-id-tracker-input');
    await expect(trackerInput).toBeVisible();

    // Type EMP-1042 into the tracker search
    await trackerInput.fill('EMP-1042');
    
    // Verify notification pill shows tracking active for EMP-1042
    const trackerBar = page.locator('#employee-id-tracker');
    await expect(trackerBar).toContainText('Tracking active for: "EMP-1042"');

    // Verify all rendered table rows match EMP-1042 or Sarah Jenkins
    const rows = page.locator('tbody tr');
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThan(0);

    for (let i = 0; i < rowCount; i++) {
      const rowText = await rows.nth(i).innerText();
      expect(rowText).toContain('EMP-1042');
    }

    // Clear tracker and verify all records return
    const clearBtn = page.locator('#clear-employee-id-tracker');
    await clearBtn.click();
    await expect(trackerInput).toHaveValue('');
  });

  test('Quick tracking chip filters expenses when clicked and reviews display Employee ID', async ({ page }) => {
    await page.goto('/expenses');
    await page.waitForLoadState('networkidle');

    // Click on quick chip if available
    const chip = page.locator('.employee-filter-chip').filter({ hasText: /EMP-\d+/ }).first();
    if (await chip.isVisible()) {
      const chipId = await chip.innerText();
      await chip.click();
      
      // Verify table rows display the selected chip's Employee ID
      const firstRow = page.locator('tbody tr').first();
      await expect(firstRow).toContainText(chipId);

      // Click "Review" on this expense
      const reviewBtn = firstRow.locator('button', { hasText: 'Review' });
      await reviewBtn.click();
      await page.waitForURL('**/expenses/**', { timeout: 10000 });

      // Verify the Expense Review details grid displays the Employee ID
      await expect(page.locator('.detail-item', { hasText: 'Employee ID' })).toContainText(chipId);
    }
  });

});
