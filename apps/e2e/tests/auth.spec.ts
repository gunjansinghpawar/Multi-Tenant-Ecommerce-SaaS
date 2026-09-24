import { test, expect } from '@playwright/test';

test('login page loads and has required fields', async ({ page }) => {
  await page.goto('/login');
  
  // Verify login page structure
  await expect(page.locator('text=Sign In').first()).toBeVisible();
  await expect(page.locator('input[type="email"]')).toBeVisible();
  await expect(page.locator('input[type="password"]')).toBeVisible();
  await expect(page.locator('button[type="submit"]')).toBeVisible();
});
