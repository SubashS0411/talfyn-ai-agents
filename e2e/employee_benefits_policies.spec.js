// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Flow 7: Employee Benefits & Dynamic Policy Rule Governance', () => {

  test.beforeEach(async ({ page }) => {
    // Login as Acme Corp Company Admin
    await page.goto('/login');
    await page.fill('#email', 'admin@acmecorp.com');
    await page.fill('#password', 'companyadmin123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 10000 });
  });

  test('Expenses section displays Employee Benefits banner with predefined dropdown and view button', async ({ page }) => {
    await page.goto('/expenses');
    await expect(page.locator('h1')).toContainText('Expenses');

    // 1. Verify "Employee Benefits" banner is at the top
    const benefitsBanner = page.locator('.employee-benefits-banner');
    await expect(benefitsBanner).toBeVisible();
    await expect(benefitsBanner).toContainText('Employee Benefits');

    // 2. Verify predefined benefits plan dropdown is populated
    const planSelect = page.locator('#benefits-plan-select');
    await expect(planSelect).toBeVisible();
    
    // Check that dropdown contains options
    await expect(planSelect.locator('option')).not.toHaveCount(0);
    const selectOptions = await planSelect.locator('option').allTextContents();
    const hasHealthPlan = selectOptions.some(opt => opt.includes('Health') || opt.includes('Travel') || opt.includes('Shield'));
    expect(hasHealthPlan).toBeTruthy();

    // 3. Click "View Benefits" button
    const viewBenefitsBtn = page.locator('#view-benefits-btn');
    await expect(viewBenefitsBtn).toBeVisible();
    await viewBenefitsBtn.click();

    // 4. Verify Benefits Plan Overview modal opens with details
    const modal = page.locator('.modal-content');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText(/Employee Benefits:/i);
    await expect(modal).toContainText(/Reimbursement Cap/i);
    await expect(modal).toContainText(/Coverage Scope/i);
    await expect(modal).toContainText(/Eligibility/i);

    // 5. Close modal
    await modal.locator('button:has-text("Close")').click();
    await expect(modal).not.toBeVisible({ timeout: 5000 });
  });

  test('Knowledge & Policies can temporarily pause, stop, and reactivate rules', async ({ page }) => {
    await page.goto('/knowledge');
    await expect(page.locator('h1')).toContainText('Knowledge & Policies');

    // Wait for policy cards to load
    const policyCards = page.locator('.policy-card');
    await expect(policyCards.first()).toBeVisible({ timeout: 10000 });

    // Target the first policy card directly
    const targetCard = policyCards.first();
    await expect(targetCard).toBeVisible();

    // Ensure it is in active state or transition through states
    const pauseBtn = targetCard.locator('button:has-text("Pause")');
    if (await pauseBtn.isVisible()) {
      // 1. Pause
      await pauseBtn.click();
      await expect(page.locator('.toast, .toast-container').first()).toBeVisible({ timeout: 8000 });
      await expect(targetCard.locator('text=Temporarily Paused')).toBeVisible();

      // 2. Stop
      const stopBtn = targetCard.locator('button:has-text("Stop")');
      await stopBtn.click();
      await expect(targetCard.locator('text=Stopped')).toBeVisible();

      // 3. Reactivate
      const reactivateBtn = targetCard.locator('button:has-text("Reactivate")');
      await reactivateBtn.click();
      await expect(targetCard.locator('.badge').filter({ hasText: 'Active' })).toBeVisible();
    } else {
      // If already stopped or paused, reactivate
      const reactivateBtn = targetCard.locator('button:has-text("Reactivate"), button:has-text("Resume")').first();
      await reactivateBtn.click();
      await expect(targetCard.locator('.badge').filter({ hasText: 'Active' })).toBeVisible();
    }
  });

  test('Can create a new benefit plan in Knowledge & Policies and see it in the Expenses dropdown, then remove it', async ({ page }) => {
    // 1. Go to Knowledge & Policies and click "Add Benefit Plan"
    await page.goto('/knowledge');
    const addBenefitBtn = page.locator('button:has-text("Add Benefit Plan")');
    await expect(addBenefitBtn).toBeVisible();
    await addBenefitBtn.click();

    // Verify modal opened
    const modal = page.locator('.modal-content');
    await expect(modal).toBeVisible();

    // Fill form for new benefit plan
    const uniqueName = `Executive Mental Health & Spa Grant ${Date.now()}`;
    await modal.locator('input[placeholder*="Health & Wellness"]').fill(uniqueName);
    await modal.locator('input[placeholder="25000"]').fill('38000');
    await modal.locator('textarea[placeholder*="Detail the exact medical"]').fill('Unlimited annual access to licensed clinical therapists, mindfulness coaches, and restorative retreats.');

    // Save plan
    await modal.locator('button:has-text("Add to Dropdown")').click();

    // Verify toast
    const toast = page.locator('.toast, .toast-container');
    await expect(toast.first()).toBeVisible({ timeout: 8000 });
    await expect(toast.first()).toContainText(/Benefit Plan Created/i);

    // 2. Go to Expenses page and verify it appears in the dropdown
    await page.goto('/expenses');
    const planSelect = page.locator('#benefits-plan-select');
    await expect(planSelect).toBeVisible();
    await expect(planSelect).toContainText(uniqueName);

    // Select the new plan and click View Benefits
    await planSelect.selectOption({ label: uniqueName });
    await page.locator('#view-benefits-btn').click();

    // Verify modal displays the custom allowance and description
    const viewModal = page.locator('.modal-content');
    await expect(viewModal).toBeVisible();
    await expect(viewModal).toContainText('₹38,000');
    await expect(viewModal).toContainText('mindfulness coaches');
    await viewModal.locator('button:has-text("Close")').click();

    // 3. Return to Knowledge & Policies and remove the plan from dropdown
    await page.goto('/knowledge');
    const customCard = page.locator('.policy-card', { hasText: uniqueName });
    await expect(customCard).toBeVisible();

    // Accept window confirmation and delete
    page.once('dialog', async dialog => {
      await dialog.accept();
    });
    await customCard.locator('.delete-policy-btn').click();

    // Verify plan is removed from Knowledge cards
    await expect(customCard).not.toBeVisible({ timeout: 8000 });

    // 4. Return to Expenses and verify it is removed from the dropdown
    await page.goto('/expenses');
    await expect(page.locator('#benefits-plan-select')).not.toContainText(uniqueName);
  });

});
