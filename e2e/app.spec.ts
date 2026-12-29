import { expect, test, type Page } from '@playwright/test';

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

// The page's own status region; the framework's route announcer is not ours and must stay silent.
const STATUS = '[role="status"]:not(#svelte-announcer)';

async function open(page: Page) {
	await page.goto('./');
	await page.locator('form[data-ready]').waitFor();
}

test('nothing is announced or measured before a choice', async ({ page }) => {
	await open(page);
	await expect(page.locator(STATUS)).toHaveText('');
	await expect(page.getByRole('table', { name: 'Who the program reached' })).toHaveCount(0);
});

test('picking a program shows who qualified, was reached and was held out', async ({ page }) => {
	await open(page);
	await page.getByLabel('Program', { exact: true }).selectOption('PG01');
	const reach = page.getByRole('table', { name: 'Who the program reached' });
	const people: number[] = [];
	for (const name of ['Qualify', 'Reached', 'Held out']) {
		const row = reach.getByRole('row').filter({ has: page.getByRole('rowheader', { name, exact: true }) });
		const cell = (await row.getByRole('cell').innerText()).trim();
		expect(cell).toMatch(/^\d+$/);
		people.push(Number(cell));
	}
	expect(people[1] + people[2]).toBe(people[0]);
});

test('picking a program shows the holdout measurement and a verdict', async ({ page }) => {
	await open(page);
	await page.getByLabel('Program', { exact: true }).selectOption('PG01');
	const table = page.getByRole('table', { name: 'Holdout measurement' });
	for (const name of ['People', 'With the outcome', 'Outcome rate']) {
		await expect(table.getByRole('columnheader', { name, exact: true })).toBeVisible();
	}
	for (const name of ['Reached', 'Held out']) {
		const row = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name, exact: true }) });
		await expect(row.getByRole('cell')).toHaveCount(3);
		await expect(row.getByRole('cell').nth(2)).toHaveText(/^\s*\d+\.\d%\s*$/);
	}
	await expect(page.getByText('Difference (reached minus held out)')).toHaveText(
		/: [+-]?\d+\.\d percentage points, 95% confidence interval -?\d+\.\d to -?\d+\.\d\./
	);
	await expect(page.locator('[data-verdict]')).toHaveText(
		/^(worked|no detectable effect|did harm)$/
	);
});

test('the choice and its verdict are announced through one status region', async ({ page }) => {
	await open(page);
	await page.getByLabel('Program', { exact: true }).selectOption('PG01');
	await expect(page.locator(STATUS)).toHaveCount(1);
	await expect(page.locator(STATUS)).toHaveText(/^PG01 Quiet-fortnight nudge:/);
	await expect(page.locator(STATUS)).toContainText('Holdout verdict:');
	for (const text of await page.locator('#svelte-announcer').allInnerTexts()) {
		expect(text.trim()).toBe('');
	}
});

test('a program can be picked with the keyboard alone', async ({ page }) => {
	await open(page);
	const select = page.getByLabel('Program', { exact: true });
	for (let presses = 0; presses < 10; presses += 1) {
		await page.keyboard.press('Tab');
		if (await select.evaluate((element) => element === document.activeElement)) break;
	}
	await expect(select).toBeFocused();
	const outline = await select.evaluate((element) => {
		const style = getComputedStyle(element);
		return { style: style.outlineStyle, width: style.outlineWidth };
	});
	expect(outline.style).not.toBe('none');
	expect(outline.width).not.toBe('0px');
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('ArrowDown');
	await expect(page.locator(STATUS)).toHaveText(/^PG02/);
});

test('no program shows a broken number', async ({ page }) => {
	await open(page);
	for (let i = 1; i <= 12; i += 1) {
		const id = `PG${String(i).padStart(2, '0')}`;
		await page.getByLabel('Program', { exact: true }).selectOption(id);
		await expect(page.locator(STATUS)).toHaveText(new RegExp(`^${id} `));
		const text = await page.locator('body').innerText();
		for (const broken of ['NaN', 'undefined', 'null']) expect(text).not.toContain(broken);
	}
});
