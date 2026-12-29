import type { Program, ProgramDef } from './program.ts';

/** Two-sided normal critical values by confidence level in percent. */
export const Z = { 90: 1.645, 95: 1.96, 99: 2.576 } as const;

/** One decimal, halves up. The + 0 turns a negative zero into zero. */
export function round1(x: number): number {
	return Math.floor(x * 10 + 0.5) / 10 + 0;
}

export interface GroupCount {
	people: number;
	withOutcome: number;
}

export type Group = GroupCount & { ratePct: number | null };

export type Verdict = 'worked' | 'no detectable effect' | 'did harm' | 'not defined';

export interface Holdout {
	reached: Group;
	heldOut: Group;
	diffPp: number | null;
	lowerPp: number | null;
	upperPp: number | null;
	verdict: Verdict;
	reason: string | null;
}

export interface Counts {
	qualified: number;
	reached: GroupCount;
	heldOut: GroupCount;
}

export function counts(program: Program): Counts {
	const reached = { people: 0, withOutcome: 0 };
	const heldOut = { people: 0, withOutcome: 0 };
	for (const entry of program.qualified) {
		const group = entry.heldOut ? heldOut : reached;
		group.people += 1;
		if (entry.outcome) group.withOutcome += 1;
	}
	return { qualified: program.qualified.length, reached, heldOut };
}

function withRate(group: GroupCount): Group {
	return {
		people: group.people,
		withOutcome: group.withOutcome,
		ratePct: group.people === 0 ? null : round1((100 * group.withOutcome) / group.people)
	};
}

/** Difference in outcome rate, reached minus held out, with a 95% normal-approximation interval. */
export function holdout(reached: GroupCount, heldOut: GroupCount): Holdout {
	const groups = { reached: withRate(reached), heldOut: withRate(heldOut) };
	const undefinedFor = (diffPp: number | null, reason: string): Holdout => ({
		...groups,
		diffPp,
		lowerPp: null,
		upperPp: null,
		verdict: 'not defined',
		reason
	});
	if (reached.people === 0) {
		return undefinedFor(null, 'No one was reached, so there is no outcome rate to compare.');
	}
	if (heldOut.people === 0) {
		return undefinedFor(null, 'No one was held out, so there is nothing to compare against.');
	}
	const p1 = reached.withOutcome / reached.people;
	const p0 = heldOut.withOutcome / heldOut.people;
	const diffPp = round1(100 * (p1 - p0));
	const se = Math.sqrt((p1 * (1 - p1)) / reached.people + (p0 * (1 - p0)) / heldOut.people);
	if (se === 0) {
		return undefinedFor(
			diffPp,
			'The outcome was the same for everyone within each group, so an interval cannot be computed.'
		);
	}
	const half = Z[95] * se;
	const lowerPp = round1(100 * (p1 - p0 - half));
	const upperPp = round1(100 * (p1 - p0 + half));
	// Decided from the rounded bounds, so the verdict always agrees with the numbers shown.
	const verdict = lowerPp > 0 ? 'worked' : upperPp < 0 ? 'did harm' : 'no detectable effect';
	return { ...groups, diffPp, lowerPp, upperPp, verdict, reason: null };
}

export function statusText(def: ProgramDef, c: Counts, m: Holdout): string {
	const text =
		`${def.id} ${def.name}: ${c.qualified} qualify, ${c.reached.people} reached, ` +
		`${c.heldOut.people} held out. Holdout verdict: ${m.verdict}.`;
	return m.reason === null ? text : `${text} ${m.reason}`;
}
