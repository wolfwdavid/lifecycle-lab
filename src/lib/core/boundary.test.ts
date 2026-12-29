import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Lints a short probe as if it were the named file, with the project's own config.
const eslint = new ESLint({ cwd: fileURLToPath(new URL('../../../', import.meta.url)) });

async function banned(
	source: string,
	filePath: string,
	ruleId = 'no-restricted-imports'
): Promise<boolean> {
	const text = filePath.endsWith('.svelte') ? `<script lang="ts">\n${source}\n</script>` : source;
	const [result] = await eslint.lintText(text + '\n', { filePath });
	return result.messages.some((message) => message.ruleId === ruleId && message.severity === 2);
}

const TRUTH = "import { PROGRAM_TRUTH } from '#lib/data/truth.ts';";
const probe = { timeout: 30000 };

describe('only the generator reads the true effects', () => {
	for (const filePath of [
		'src/lib/core/measure.ts',
		'src/lib/core/program.ts',
		'src/lib/core/measure.test.ts',
		'src/lib/data/lab.ts',
		'src/lib/data/programs.ts',
		'src/routes/+page.svelte',
		'src/routes/results/probe.ts',
		'src/lib/ui/probe.ts',
		'e2e/probe.ts'
	]) {
		it(`${filePath} may not import the truth record`, probe, async () => {
			expect(await banned(TRUTH, filePath)).toBe(true);
		});
	}

	it('a relative spelling is caught too', probe, async () => {
		expect(
			await banned("import { PROGRAM_TRUTH } from '../data/truth.ts';", 'src/lib/core/measure.ts')
		).toBe(true);
	});

	for (const filePath of ['src/lib/core/generator.ts', 'src/lib/core/generator.test.ts']) {
		it(`${filePath} may import the truth record`, probe, async () => {
			expect(await banned(TRUTH, filePath)).toBe(false);
		});
	}

	it('the generator still may not import the framework', probe, async () => {
		expect(await banned("import { page } from '$app/state';", 'src/lib/core/generator.ts')).toBe(
			true
		);
	});
});

describe('core arithmetic is the same on every engine', () => {
	for (const call of ['Math.round(1)', 'Math.max(1, 2)']) {
		it(`${call} is banned in core`, probe, async () => {
			expect(
				await banned(`export const x = ${call};`, 'src/lib/core/measure.ts', 'no-restricted-syntax')
			).toBe(true);
		});
	}

	for (const call of ['Math.floor(1)', 'Math.sqrt(4)']) {
		it(`${call} is allowed in core`, probe, async () => {
			expect(
				await banned(`export const x = ${call};`, 'src/lib/core/measure.ts', 'no-restricted-syntax')
			).toBe(false);
		});
	}
});
