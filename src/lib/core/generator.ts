import { PROGRAM_DEFS } from '#lib/data/programs.ts';
import { PROGRAM_TRUTH, SIM_TRUTH } from '#lib/data/truth.ts';
import {
	parseProgramDef,
	PLANS,
	qualifies,
	REGIONS,
	WEEKS,
	type Lab,
	type Person,
	type Program,
	type ProgramDef,
	type Qualified
} from './program.ts';

export const SEED = 20261228;
export const SIM_SEED = 20270101;
export const SIM_COUNT = 600;
export const SIM_PEOPLE = 2000;

/** Park-Miller generator. Every product stays below 2^53, so it is exact in doubles. */
export function lehmer(seed: number): () => number {
	let s = seed;
	return () => {
		s = (s * 48271) % 2147483647;
		return s;
	};
}

// Per person and week: the chance of being active (per mille) and the draw that decides it.
// Neither leaves this module.
interface Hidden {
	q: number[][];
	u: number[][];
}

function population(next: () => number, size: number): { people: Person[]; hidden: Hidden } {
	const people: Person[] = [];
	const hidden: Hidden = { q: [], u: [] };
	for (let i = 0; i < size; i += 1) {
		const joinWeek = next() % 12;
		const planIx = next() % 3;
		const regionIx = next() % 4;
		const base = 400 + 100 * (next() % 4) + 50 * planIx;
		const activity: number[] = [];
		const qs: number[] = [];
		const us: number[] = [];
		let shock = 0;
		for (let w = 0; w < WEEKS; w += 1) {
			// The shock halves every week: a quiet spell fades on its own.
			shock = Math.floor(shock / 2) + (next() % 201) - 100;
			const u = next() % 1000;
			let decay = w >= joinWeek ? 10 * (w - joinWeek) : 0;
			if (decay > 250) decay = 250;
			let q = base + shock - decay;
			if (q < 100) q = 100;
			if (q > 900) q = 900;
			qs.push(q);
			us.push(u);
			activity.push(w < joinWeek || u >= q ? 0 : 1 + Math.floor((u * 7) / q));
		}
		people.push({
			id: 'P' + String(i + 1).padStart(4, '0'),
			joinWeek,
			plan: PLANS[planIx],
			region: REGIONS[regionIx],
			activity
		});
		hidden.q.push(qs);
		hidden.u.push(us);
	}
	return { people, hidden };
}

function run(
	next: () => number,
	people: Person[],
	hidden: Hidden,
	def: ProgramDef,
	effect: number
): Program {
	const ow = def.trigger.week + def.outcome.windowWeeks;
	const qualified: Qualified[] = [];
	people.forEach((person, i) => {
		if (!qualifies(person, def)) return;
		const heldOut = next() % 5 === 0;
		// q stays in 100 to 900 and effect in -100 to 100, so the touch moves the chance by exactly effect / 1000.
		const outcome = hidden.u[i][ow] < hidden.q[i][ow] + (heldOut ? 0 : effect);
		qualified.push({ person: i, heldOut, outcome });
	});
	return { ...def, qualified };
}

function checked(input: unknown): ProgramDef {
	const result = parseProgramDef(input);
	if (!result.ok) throw new Error(result.message);
	return result.def;
}

/** The bundled population and the 12 programs, each run on the same untouched population. */
export function generate(): Lab {
	const next = lehmer(SEED);
	const { people, hidden } = population(next, 6000);
	const programs = PROGRAM_DEFS.map((input) => {
		const def = checked(input);
		const effect = PROGRAM_TRUTH[def.id];
		if (effect === undefined) throw new Error(`${def.id}: no entry in the truth record`);
		return run(next, people, hidden, def, effect);
	});
	return { people, programs };
}

/** The grading set, one simulated program at a time so only one population is in memory. */
export function* simulated(): Generator<{ people: Person[]; program: Program }> {
	const next = lehmer(SIM_SEED);
	for (let k = 0; k < SIM_COUNT; k += 1) {
		const { people, hidden } = population(next, SIM_PEOPLE);
		const week = 14 + (next() % 8);
		const lookbackWeeks = 1 + (next() % 2);
		const maxActiveDays = next() % 3;
		const windowWeeks = 1 + (next() % 4);
		const def = checked({
			id: 'S' + String(k + 1).padStart(3, '0'),
			name: `Simulated program ${k + 1}`,
			touch: 'Simulated touch',
			segment: { plan: 'any', region: 'any' },
			trigger: { week, lookbackWeeks, maxActiveDays },
			outcome: { name: 'Active in the outcome week', windowWeeks }
		});
		yield { people, program: run(next, people, hidden, def, SIM_TRUTH[k]) };
	}
}
