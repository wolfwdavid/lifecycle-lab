import { describe, expect, it } from 'vitest';
import { counts, holdout, round1, statusText, Z, type Holdout } from './measure.ts';
import type { Program } from './program.ts';

const NO_ONE_REACHED = 'No one was reached, so there is no outcome rate to compare.';
const NO_ONE_HELD_OUT = 'No one was held out, so there is nothing to compare against.';
const NO_VARIATION =
	'The outcome was the same for everyone within each group, so an interval cannot be computed.';

function noNaN(result: Holdout) {
	for (const value of [
		result.reached.ratePct,
		result.heldOut.ratePct,
		result.diffPp,
		result.lowerPp,
		result.upperPp
	]) {
		expect(Number.isNaN(value)).toBe(false);
	}
}

describe('constants and rounding', () => {
	it('uses 1.96 for a 95% interval', () => {
		expect(Z[95]).toBe(1.96);
	});

	it('rounds halves up to one decimal and never gives negative zero', () => {
		expect(Object.is(round1(-0.04), 0)).toBe(true);
		expect(round1(2.25)).toBe(2.3);
		expect(round1(-2.25)).toBe(-2.2);
	});
});

// Each case is worked by hand; the method is fixed by these alone.
describe('holdout', () => {
	it('A: an interval that spans zero is no detectable effect', () => {
		// p1 = 80/200 = 0.4, p0 = 15/50 = 0.3, difference 0.1
		// se = sqrt(0.4*0.6/200 + 0.3*0.7/50) = sqrt(0.0012 + 0.0042) = 0.073485
		// half = 1.96 * 0.073485 = 0.144030; bounds -0.044030 and 0.244030
		const result = holdout({ people: 200, withOutcome: 80 }, { people: 50, withOutcome: 15 });
		expect(result).toEqual({
			reached: { people: 200, withOutcome: 80, ratePct: 40 },
			heldOut: { people: 50, withOutcome: 15, ratePct: 30 },
			diffPp: 10,
			lowerPp: -4.4,
			upperPp: 24.4,
			verdict: 'no detectable effect',
			reason: null
		});
		noNaN(result);
	});

	it('B: an interval wholly above zero is worked', () => {
		// p1 = 0.5, p0 = 0.4, difference 0.1
		// se = sqrt(0.5*0.5/1000 + 0.4*0.6/250) = sqrt(0.00025 + 0.00096) = 0.034785
		// half = 0.068179; bounds 0.031821 and 0.168179
		const result = holdout({ people: 1000, withOutcome: 500 }, { people: 250, withOutcome: 100 });
		expect(result).toEqual({
			reached: { people: 1000, withOutcome: 500, ratePct: 50 },
			heldOut: { people: 250, withOutcome: 100, ratePct: 40 },
			diffPp: 10,
			lowerPp: 3.2,
			upperPp: 16.8,
			verdict: 'worked',
			reason: null
		});
		noNaN(result);
	});

	it('C: an interval wholly below zero is did harm', () => {
		// p1 = 0.3, p0 = 0.4, difference -0.1
		// se = sqrt(0.3*0.7/1000 + 0.4*0.6/250) = sqrt(0.00021 + 0.00096) = 0.034205
		// half = 0.067042; bounds -0.167042 and -0.032958
		const result = holdout({ people: 1000, withOutcome: 300 }, { people: 250, withOutcome: 100 });
		expect(result).toEqual({
			reached: { people: 1000, withOutcome: 300, ratePct: 30 },
			heldOut: { people: 250, withOutcome: 100, ratePct: 40 },
			diffPp: -10,
			lowerPp: -16.7,
			upperPp: -3.3,
			verdict: 'did harm',
			reason: null
		});
		noNaN(result);
	});

	it('D: the verdict is decided after rounding', () => {
		// p1 = 477/1600 = 0.298125, p0 = 0.25, difference 0.048125
		// se = sqrt(0.298125*0.701875/1600 + 0.25*0.75/400) = sqrt(0.000130779 + 0.00046875) = 0.024485
		// half = 0.047991; lower bound 0.000134 (0.013 points) rounds to 0.0, which is not above zero
		const result = holdout({ people: 1600, withOutcome: 477 }, { people: 400, withOutcome: 100 });
		expect(result).toEqual({
			reached: { people: 1600, withOutcome: 477, ratePct: 29.8 },
			heldOut: { people: 400, withOutcome: 100, ratePct: 25 },
			diffPp: 4.8,
			lowerPp: 0,
			upperPp: 9.6,
			verdict: 'no detectable effect',
			reason: null
		});
		noNaN(result);
	});

	it('E: no one held out is not defined', () => {
		const result = holdout({ people: 20, withOutcome: 10 }, { people: 0, withOutcome: 0 });
		expect(result).toEqual({
			reached: { people: 20, withOutcome: 10, ratePct: 50 },
			heldOut: { people: 0, withOutcome: 0, ratePct: null },
			diffPp: null,
			lowerPp: null,
			upperPp: null,
			verdict: 'not defined',
			reason: NO_ONE_HELD_OUT
		});
		noNaN(result);
	});

	it('F: no one reached is not defined', () => {
		const result = holdout({ people: 0, withOutcome: 0 }, { people: 10, withOutcome: 5 });
		expect(result).toEqual({
			reached: { people: 0, withOutcome: 0, ratePct: null },
			heldOut: { people: 10, withOutcome: 5, ratePct: 50 },
			diffPp: null,
			lowerPp: null,
			upperPp: null,
			verdict: 'not defined',
			reason: NO_ONE_REACHED
		});
		noNaN(result);
	});

	it('G: no variation within either group is not defined', () => {
		// p1 = 1, p0 = 0: both variances are 0, so se = 0 and there is no interval
		const result = holdout({ people: 20, withOutcome: 20 }, { people: 10, withOutcome: 0 });
		expect(result).toEqual({
			reached: { people: 20, withOutcome: 20, ratePct: 100 },
			heldOut: { people: 10, withOutcome: 0, ratePct: 0 },
			diffPp: 100,
			lowerPp: null,
			upperPp: null,
			verdict: 'not defined',
			reason: NO_VARIATION
		});
		noNaN(result);
	});
});

const def = {
	id: 'PG00',
	name: 'Test program',
	touch: 'A test touch',
	segment: { plan: 'any', region: 'any' },
	trigger: { week: 14, lookbackWeeks: 2, maxActiveDays: 2 },
	outcome: { name: 'Active in the outcome week', windowWeeks: 2 }
} as const;

describe('counts', () => {
	it('counts people and outcomes in each group', () => {
		const program: Program = {
			...def,
			qualified: [
				{ person: 0, heldOut: false, outcome: true },
				{ person: 1, heldOut: true, outcome: false },
				{ person: 2, heldOut: false, outcome: false },
				{ person: 3, heldOut: true, outcome: true },
				{ person: 4, heldOut: false, outcome: true }
			]
		};
		expect(counts(program)).toEqual({
			qualified: 5,
			reached: { people: 3, withOutcome: 2 },
			heldOut: { people: 2, withOutcome: 1 }
		});
	});
});

describe('statusText', () => {
	it('names the program, the three counts and the verdict', () => {
		const reached = { people: 1000, withOutcome: 500 };
		const heldOut = { people: 250, withOutcome: 100 };
		expect(statusText(def, { qualified: 1250, reached, heldOut }, holdout(reached, heldOut))).toBe(
			'PG00 Test program: 1250 qualify, 1000 reached, 250 held out. Holdout verdict: worked.'
		);
	});

	it('gives the reason when the verdict is not defined', () => {
		const reached = { people: 20, withOutcome: 10 };
		const heldOut = { people: 0, withOutcome: 0 };
		expect(statusText(def, { qualified: 20, reached, heldOut }, holdout(reached, heldOut))).toBe(
			'PG00 Test program: 20 qualify, 20 reached, 0 held out. Holdout verdict: not defined. ' +
				NO_ONE_HELD_OUT
		);
	});
});
