import { describe, expect, it } from 'vitest';
import { PROGRAM_DEFS } from '#lib/data/programs.ts';
import { parseProgramDef, qualifies, WEEKS, type Person } from './program.ts';

const PG01 = PROGRAM_DEFS[0];
const PG02 = PROGRAM_DEFS[1];

function message(input: unknown): string {
	const result = parseProgramDef(input);
	return result.ok ? 'accepted' : result.message;
}

describe('parseProgramDef', () => {
	it('accepts each of the 12 definitions', () => {
		expect(PROGRAM_DEFS).toHaveLength(12);
		for (const def of PROGRAM_DEFS) expect(parseProgramDef(def)).toEqual({ ok: true, def });
	});

	it('names the trigger week when it is out of range', () => {
		expect(message({ ...PG01, trigger: { ...PG01.trigger, week: 30 } })).toMatch(/^trigger\.week:/);
	});

	it('names the segment plan when it is unknown', () => {
		expect(message({ ...PG01, segment: { ...PG01.segment, plan: 'gold' } })).toMatch(
			/^segment\.plan:/
		);
	});

	it('names the window when the outcome week falls after the last week', () => {
		expect(
			message({
				...PG01,
				trigger: { ...PG01.trigger, week: 24 },
				outcome: { ...PG01.outcome, windowWeeks: 3 }
			})
		).toMatch(/^outcome\.windowWeeks:/);
	});

	it('rejects an extra key', () => {
		expect(parseProgramDef({ ...PG01, extra: 1 }).ok).toBe(false);
	});
});

// A person active 0 days every week except the two weeks before week 14.
function person(week12: number, week13: number, over: Partial<Person> = {}): Person {
	const activity = Array.from({ length: WEEKS }, () => 0);
	activity[12] = week12;
	activity[13] = week13;
	return { id: 'T0001', joinWeek: 0, plan: 'free', region: 'north', activity, ...over };
}

describe('qualifies', () => {
	it('takes a person at the limit and leaves out one above it', () => {
		expect(qualifies(person(1, 1), PG01)).toBe(true);
		expect(qualifies(person(2, 1), PG01)).toBe(false);
	});

	it('leaves out a person on another plan', () => {
		expect(qualifies(person(0, 0), PG02)).toBe(true);
		expect(qualifies(person(0, 0, { plan: 'team' }), PG02)).toBe(false);
	});

	it('leaves out a person who joined inside the lookback', () => {
		expect(qualifies(person(0, 0, { joinWeek: 12 }), PG01)).toBe(true);
		expect(qualifies(person(0, 0, { joinWeek: 13 }), PG01)).toBe(false);
	});
});
