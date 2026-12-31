// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Flow 10: Knowledge Rules in Expenses Dropdown & Add Expense Action', () => {

  test.beforeEach(async ({ page }) => {
    // Login as Acme Corp Company Admin
    await page.goto('/login');
    await page.fill('#email', 'admin@acmecorp.com');
    await page.fill('#password', 'companyadmin123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 10000 });
  });

  test('New rule added in Knowledge & Policies (Trip Leave Allowance) is listed in Expenses dropdown', async ({ page }) => {
    await page.goto('/expenses');
    await page.waitForLoadState('networkidle');

    // Locate the Benefits Plan select dropdown
    const planSelect = page.locator('#benefits-plan-select');
    await expect(planSelect).toBeVisible();

    // Check that "Trip Leave Allowance" is listed in the options
    const options = await planSelect.locator('option').allTextContents();
    const hasTripRule = options.some(opt => opt.includes('Trip Leave Allowance'));
    expect(hasTripRule).toBeTruthy();

    // Select "Trip Leave Allowance" from the dropdown
    await planSelect.selectOption({ label: options.find(o => o.includes('Trip Leave Allowance')) });

    // Verify preview card shows Trip Leave Allowance
    const banner = page.locator('.employee-benefits-banner');
    await expect(banner).toContainText('Trip Leave Allowance');
    await expect(banner).toContainText('₹25,000');
  });

  test('Expenses section displays "Add Expense" button and allows adding a new expense', async ({ page }) => {
    await page.goto('/expenses');
    await page.waitForLoadState('networkidle');

    // 1. Verify "Add Expense" button is visible
    const addExpenseBtn = page.locator('#add-expense-btn');
    await expect(addExpenseBtn).toBeVisible();
    await expect(addExpenseBtn).toHaveText(/Add Expense/);

    // 2. Click "Add Expense" to open modal
    await addExpenseBtn.click();
    const modal = page.locator('.modal-content');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText('Add New Expense');

    // 3. Fill out the expense form
    // Check if the rules dropdown inside modal contains Trip Leave Allowance
    const modalRuleSelect = page.locator('#expense-rule-select');
    await expect(modalRuleSelect).toBeVisible();
    const modalOptions = await modalRuleSelect.locator('option').allTextContents();
    expect(modalOptions.some(o => o.includes('Trip Leave Allowance'))).toBeTruthy();

    await page.fill('input[type="number"]', '3450');
    await page.fill('input[type="date"]', '2026-11-02');

    // 4. Submit the new expense
    const submitModalBtn = page.locator('#submit-expense-modal-btn');
    await expect(submitModalBtn).toBeVisible();
    await submitModalBtn.click();

    // 5. Verify modal closes and expense list refreshes
    await expect(modal).not.toBeVisible({ timeout: 15000 });
    await page.waitForLoadState('networkidle');
    await expect(page.locator('tbody tr').filter({ hasText: '3450' }).first()).toBeVisible();
  });

});
