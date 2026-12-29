import { expect, test } from '@playwright/test';

let failedResponses: string[];
let consoleErrors: string[];
let offOriginRequests: string[];

test.beforeEach(({ page, baseURL }) => {
	const origin = new URL(baseURL ?? '').origin + '/';
	failedResponses = [];
	consoleErrors = [];
	offOriginRequests = [];
	page.on('response', (response) => {
		if (response.status() >= 400) failedResponses.push(`${response.status()} ${response.url()}`);
	});
	page.on('console', (message) => {
		if (message.type() === 'error') consoleErrors.push(message.text());
	});
	page.on('request', (request) => {
		if (!request.url().startsWith(origin)) offOriginRequests.push(request.url());
	});
});

test.afterEach(() => {
	expect(failedResponses).toEqual([]);
	expect(consoleErrors).toEqual([]);
	expect(offOriginRequests).toEqual([]);
});
test('shell loads under the base path', async ({ page }) => {
	await page.goto('./');
	await expect(page.locator('h1')).toHaveText('lifecycle-lab');
	await expect(page.getByText('All data on this page is invented.')).toBeVisible();
	expect(new URL(page.url()).pathname).toBe('/lifecycle-lab/');
});

test('the 12 invented programs are listed in a real table', async ({ page }) => {
	await page.goto('./');
	const programs = page.getByRole('table', { name: 'Programs' });
	await expect(programs.locator('tbody tr')).toHaveCount(12);
	const first = programs.locator('tbody tr').filter({ hasText: 'PG01' });
	await expect(first).toContainText('Quiet-fortnight nudge');
	await expect(first).toContainText('One email listing what changed since the last visit');
	await expect(first).toContainText('Plan: any; region: any');
	await expect(first).toContainText('In week 14: at most 2 active days in the 2 weeks before');
	await expect(first).toContainText('Active in week 16 (2 weeks after the touch)');
	await expect(page.getByText('All data on this page is invented.')).toBeVisible();
});

test('people are shown as ids only', async ({ page }) => {
	await page.goto('./');
	const people = page.getByRole('table', { name: 'People (first 10 of 6000)' });
	await expect(people.locator('tbody tr')).toHaveCount(10);
	await expect(people.locator('tbody tr').first()).toHaveText(/^\s*P0001/);
});

test('the page does not show what a program really did', async ({ page }) => {
	await page.goto('./');
	await expect(page.getByRole('table', { name: 'Programs' })).toBeVisible();
	const text = (await page.locator('body').innerText()).toLowerCase();
	expect(text).not.toContain('true effect');
	expect(text).not.toContain('per mille');
});
