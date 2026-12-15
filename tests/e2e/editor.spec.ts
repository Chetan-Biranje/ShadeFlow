import { expect, test } from '@playwright/test';

test('runs the starter, configures the trigger and restores the previous draft', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Run workflow' }).click();
  await expect(page.getByRole('status')).toHaveText('Run complete.');
  await expect(page.getByText('paused · skipped')).toBeVisible();

  await page.locator('.step').getByText('Manual Trigger').click();
  await page.getByLabel('Configuration JSON').fill('{"active":false}');
  await page.getByRole('button', { name: 'Apply' }).click();
  await page.getByRole('button', { name: 'Run workflow' }).click();
  await expect(page.getByText('paused · succeeded')).toBeVisible();

  await page.getByRole('button', { name: 'Undo' }).click();
  await page.reload();
  await expect(page.getByRole('region', { name: 'Run history' }).getByRole('listitem').first())
    .toContainText('3 succeeded · 1 skipped');
  await page.getByRole('button', { name: 'Run workflow' }).click();
  await expect(page.getByText('paused · skipped')).toBeVisible();
});
