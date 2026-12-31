// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Flow 9: Benefits Utilized Sidebar & Monthwise Graphs', () => {

  test.beforeEach(async ({ page }) => {
    // Login as Acme Corp Company Admin
    await page.goto('/login');
    await page.fill('#email', 'admin@acmecorp.com');
    await page.fill('#password', 'companyadmin123');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/dashboard', { timeout: 10000 });
  });

  test('Sidebar displays "Benefits Utilized" navigation item and navigates to the page', async ({ page }) => {
    // 1. Locate "Benefits Utilized" in the sidebar
    const benefitsNavItem = page.locator('.sidebar-nav .nav-item', { hasText: 'Benefits Utilized' });
    await expect(benefitsNavItem).toBeVisible();

    // 2. Click on it
    await benefitsNavItem.click();
    await page.waitForURL('**/benefits-utilized', { timeout: 10000 });

    // 3. Verify page header
    const heading = page.locator('h1', { hasText: 'Benefits Utilized' });
    await expect(heading).toBeVisible();
    await expect(page.locator('.benefits-title-group')).toContainText('2026 Fiscal Analytics');
  });

  test('Renders top 4 telemetry KPI cards with authentic benefit metrics', async ({ page }) => {
    await page.goto('/benefits-utilized');
    await page.waitForLoadState('networkidle');

    // 1. KPI Grid
    const kpiGrid = page.locator('.benefits-kpi-grid');
    await expect(kpiGrid).toBeVisible();

    // 2. Total Benefits Utilized Card
    await expect(kpiGrid).toContainText('Total Benefits Utilized');
    await expect(kpiGrid).toContainText(/₹[0-9,]+/);

    // 3. Monthly Average Spend
    await expect(kpiGrid).toContainText('Monthly Average Spend');

    // 4. Claimant Participation
    await expect(kpiGrid).toContainText('Claimant Participation');

    // 5. Leading Benefit Plan
    await expect(kpiGrid).toContainText('Leading Benefit Plan');
  });

  test('Renders interactive monthwise SVG bar chart and allows month selection', async ({ page }) => {
    await page.goto('/benefits-utilized');
    await page.waitForLoadState('networkidle');

    // Verify SVG bar chart is present
    const svgChart = page.locator('#monthwise-benefits-svg');
    await expect(svgChart).toBeVisible();

    // Verify month labels Jan through Dec
    await expect(svgChart).toContainText('Jan');
    await expect(svgChart).toContainText('Jun');
    await expect(svgChart).toContainText('Oct');
    await expect(svgChart).toContainText('Dec');

    // Verify Monthly Cap reference text
    await expect(svgChart).toContainText('Monthly Cap: ₹55k');

    // Click on October bar group
    const octBar = svgChart.locator('.month-bar-group', { hasText: 'Oct' });
    await expect(octBar).toBeVisible();
    await octBar.click();

    // Verify the claims table or filter dropdown reacts
    const tableHeaderInfo = page.locator('.chart-card-header', { hasText: 'Itemized Claims Ledger' });
    await expect(tableHeaderInfo).toBeVisible();
  });

  test('Renders Plan Distribution Donut Chart and Employee Monthwise Progression', async ({ page }) => {
    await page.goto('/benefits-utilized');
    await page.waitForLoadState('networkidle');

    // 1. Plan Distribution Donut Legend
    const donutCard = page.locator('.chart-card', { hasText: 'Benefit Distribution by Plan' });
    await expect(donutCard).toBeVisible();
    await expect(donutCard).toContainText('Comprehensive Health & Wellness Shield');
    await expect(donutCard).toContainText('%');

    // 2. Employee Monthwise Progression Section
    const empSection = page.locator('.employee-progression-card');
    await expect(empSection).toBeVisible();
    await expect(empSection).toContainText('Employee-Wise Benefit Utilization');

    // Check that Employee IDs are displayed (EMP-1042, EMP-1088, etc.)
    await expect(empSection).toContainText('EMP-1042');
    await expect(empSection).toContainText('Sarah Jenkins');

    // Check that mini-month sparkline strips exist
    const sparklines = empSection.locator('.mini-month-strip');
    await expect(sparklines.first()).toBeVisible();
  });

  test('Filter bar allows filtering by Month, Plan, Employee and text search', async ({ page }) => {
    await page.goto('/benefits-utilized');
    await page.waitForLoadState('networkidle');

    // 1. Test Search by Employee ID "EMP-1042"
    const searchInput = page.locator('#benefits-claim-search');
    await searchInput.fill('EMP-1042');

    const tableRows = page.locator('tbody tr');
    const count = await tableRows.count();
    expect(count).toBeGreaterThan(0);

    for (let i = 0; i < count; i++) {
      const text = await tableRows.nth(i).innerText();
      expect(text).toContain('EMP-1042');
    }

    // 2. Clear search and test Month dropdown filter "Jan"
    await searchInput.fill('');
    const monthSelect = page.locator('#filter-month-select');
    await monthSelect.selectOption('Jan');

    // Verify all filtered rows are from "Jan"
    const janRows = page.locator('tbody tr');
    const janCount = await janRows.count();
    expect(janCount).toBeGreaterThan(0);
    for (let i = 0; i < janCount; i++) {
      const text = await janRows.nth(i).innerText();
      expect(text).toContain('Jan');
    }

    // 3. Reset filters
    const resetBtn = page.locator('#reset-benefits-filters');
    await expect(resetBtn).toBeVisible();
    await resetBtn.click();
    await expect(monthSelect).toHaveValue('All');
  });

});
