import { describe, expect, it } from 'vitest';
import { PROGRAM_TRUTH, SIM_TRUTH } from '#lib/data/truth.ts';
import { generate, lehmer, simulated, SIM_COUNT, SIM_PEOPLE } from './generator.ts';
import {
	parseProgramDef,
	PLANS,
	qualifies,
	REGIONS,
	WEEKS,
	type Person,
	type Program
} from './program.ts';

const lab = generate();

function outcomeWeek(program: Program): number {
	return program.trigger.week + program.outcome.windowWeeks;
}

function count(program: Program, heldOut: boolean): number {
	return program.qualified.filter((entry) => entry.heldOut === heldOut).length;
}

// Folds every generated integer, in a fixed order, into one number.
function fingerprint(h: number, people: Person[], programs: Program[]): number {
	const add = (v: number) => {
		h = (h * 31 + v + 1) % 2147483647;
	};
	for (const person of people) {
		add(person.joinWeek);
		add(PLANS.indexOf(person.plan));
		add(REGIONS.indexOf(person.region));
		for (const days of person.activity) add(days);
	}
	for (const program of programs) {
		add(program.trigger.week);
		add(program.trigger.lookbackWeeks);
		add(program.trigger.maxActiveDays);
		add(program.outcome.windowWeeks);
		for (const entry of program.qualified) {
			add(entry.person);
			add(entry.heldOut ? 1 : 0);
			add(entry.outcome ? 1 : 0);
		}
	}
	return h;
}

describe('lehmer', () => {
	it('gives the Park-Miller sequence', () => {
		const next = lehmer(1);
		expect(next()).toBe(48271);
		expect(next()).toBe(182605794);
	});
});

describe('the population', () => {
	it('is the same on every run', () => {
		expect(generate()).toEqual(lab);
	});

	it('is 6000 people with ids only', () => {
		expect(lab.people).toHaveLength(6000);
		expect(lab.people[0].id).toBe('P0001');
		expect(lab.people[5999].id).toBe('P6000');
		expect(new Set(lab.people.map((person) => person.id)).size).toBe(6000);
		for (const person of lab.people) {
			expect(person.id).toMatch(/^P\d{4}$/);
			expect(Object.keys(person).sort()).toEqual(['activity', 'id', 'joinWeek', 'plan', 'region']);
		}
	});

	it('has whole active days from 0 to 7 and none before joining', () => {
		for (const person of lab.people) {
			expect(person.joinWeek).toBeGreaterThanOrEqual(0);
			expect(person.joinWeek).toBeLessThanOrEqual(11);
			expect(PLANS).toContain(person.plan);
			expect(REGIONS).toContain(person.region);
			expect(person.activity).toHaveLength(WEEKS);
			person.activity.forEach((days, week) => {
				expect(Number.isInteger(days) && days >= 0 && days <= 7).toBe(true);
				if (week < person.joinWeek) expect(days).toBe(0);
			});
		}
	});
});

describe('the 12 programs', () => {
	it('are PG01 to PG12 in order', () => {
		expect(lab.programs.map((program) => program.id)).toEqual(
			Array.from({ length: 12 }, (_, i) => `PG${String(i + 1).padStart(2, '0')}`)
		);
	});

	it('qualify exactly the people the public rule names, in order', () => {
		for (const program of lab.programs) {
			const expected = lab.people.flatMap((person, i) => (qualifies(person, program) ? [i] : []));
			expect(program.qualified.map((entry) => entry.person)).toEqual(expected);
		}
	});

	it('each reach someone and hold someone out, about 1 in 5 over all', () => {
		let qualified = 0;
		let heldOut = 0;
		for (const program of lab.programs) {
			expect(count(program, false)).toBeGreaterThan(0);
			expect(count(program, true)).toBeGreaterThan(0);
			qualified += program.qualified.length;
			heldOut += count(program, true);
		}
		expect(heldOut / qualified).toBeGreaterThanOrEqual(0.18);
		expect(heldOut / qualified).toBeLessThanOrEqual(0.22);
	});

	it('record a held-out person as they were with no touch', () => {
		for (const program of lab.programs) {
			for (const entry of program.qualified) {
				if (!entry.heldOut) continue;
				expect(entry.outcome).toBe(lab.people[entry.person].activity[outcomeWeek(program)] >= 1);
			}
		}
	});

	// Direction only: how many outcomes a touch changed is never counted here.
	it('move a reached person only in the direction of the program', () => {
		for (const program of lab.programs) {
			const effect = PROGRAM_TRUTH[program.id];
			for (const entry of program.qualified) {
				if (entry.heldOut) continue;
				const untouched = lab.people[entry.person].activity[outcomeWeek(program)] >= 1;
				if (effect === 0) expect(entry.outcome).toBe(untouched);
				if (effect > 0 && untouched) expect(entry.outcome).toBe(true);
				if (effect < 0 && !untouched) expect(entry.outcome).toBe(false);
			}
		}
	});

	it('carry nothing of the truth record', () => {
		const text = JSON.stringify(lab);
		expect(text).not.toContain('effect');
		expect(text).not.toContain('PROGRAM_TRUTH');
	});
});

describe('the truth record', () => {
	it('has 12 program entries of the planned sizes', () => {
		const effects = Object.values(PROGRAM_TRUTH);
		expect(Object.keys(PROGRAM_TRUTH)).toEqual(lab.programs.map((program) => program.id));
		expect(effects.every((e) => Number.isInteger(e) && e >= -100 && e <= 100)).toBe(true);
		expect(effects.filter((e) => e === 0)).toHaveLength(4);
		expect(effects.filter((e) => e >= 1 && e <= 40)).toHaveLength(5);
		expect(effects.filter((e) => e >= 80)).toHaveLength(2);
		expect(effects.filter((e) => e < 0)).toHaveLength(1);
	});

	it('has 600 simulated entries, half of them zero', () => {
		expect(SIM_TRUTH).toHaveLength(600);
		expect(SIM_TRUTH.filter((e) => e === 0)).toHaveLength(300);
		for (const size of [-80, -40, -20, 20, 40, 80]) {
			expect(SIM_TRUTH.filter((e) => e === size)).toHaveLength(50);
		}
	});
});

describe('the grading set', () => {
	it('is 600 simulated programs, each on its own 2000 people', { timeout: 60000 }, () => {
		let k = 0;
		let h = 7;
		for (const { people, program } of simulated()) {
			k += 1;
			h = fingerprint(h, people, [program]);
			expect(people).toHaveLength(SIM_PEOPLE);
			expect(program.id).toBe(`S${String(k).padStart(3, '0')}`);
			const { qualified, ...def } = program;
			expect(parseProgramDef(def).ok).toBe(true);
			expect(qualified.some((entry) => entry.heldOut)).toBe(true);
			expect(qualified.some((entry) => !entry.heldOut)).toBe(true);
		}
		expect(k).toBe(SIM_COUNT);
		// Frozen before any measurement code existed: the grading set never changes.
		expect(h).toBe(281559568);
	});
});

// Frozen before any measurement code existed. If one of these fails, the data moved: undo the change.
describe('the frozen data', () => {
	it('has the pinned fingerprint', () => {
		expect(fingerprint(7, lab.people, lab.programs)).toBe(298197776);
	});

	it('starts with the pinned first person', () => {
		expect(lab.people[0]).toEqual({
			id: 'P0001',
			joinWeek: 3,
			plan: 'free',
			region: 'east',
			activity: [0, 0, 0, 6, 4, 6, 0, 5, 4, 2, 1, 5, 0, 6, 4, 2, 0, 7, 0, 7, 6, 0, 6, 0, 5, 0]
		});
	});

	it('has the pinned qualified, reached and held-out counts', () => {
		expect(
			lab.programs.map((program) => [
				program.qualified.length,
				count(program, false),
				count(program, true)
			])
		).toEqual([
			[2210, 1799, 411],
			[764, 616, 148],
			[580, 461, 119],
			[425, 327, 98],
			[353, 281, 72],
			[747, 595, 152],
			[412, 314, 98],
			[510, 413, 97],
			[476, 385, 91],
			[2334, 1894, 440],
			[970, 774, 196],
			[3359, 2653, 706]
		]);
	});
});
