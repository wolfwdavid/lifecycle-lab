import { z } from 'zod';

export const WEEKS = 26;
export const PLANS = ['free', 'team', 'business'] as const;
export const REGIONS = ['north', 'south', 'east', 'west'] as const;

export type Plan = (typeof PLANS)[number];
export type Region = (typeof REGIONS)[number];

export interface Person {
	id: string;
	joinWeek: number;
	plan: Plan;
	region: Region;
	/** Active days (0 to 7) in each of the 26 weeks. */
	activity: number[];
}

export const ProgramDefSchema = z
	.strictObject({
		id: z.string().min(1),
		name: z.string().min(1),
		touch: z.string().min(1),
		segment: z.strictObject({
			plan: z.enum(['any', ...PLANS]),
			region: z.enum(['any', ...REGIONS])
		}),
		trigger: z.strictObject({
			week: z.number().int().min(4).max(24),
			lookbackWeeks: z.number().int().min(1).max(4),
			maxActiveDays: z.number().int().min(0).max(28)
		}),
		outcome: z.strictObject({
			name: z.string().min(1),
			windowWeeks: z.number().int().min(1).max(4)
		})
	})
	.refine((def) => def.trigger.week + def.outcome.windowWeeks <= WEEKS - 1, {
		path: ['outcome', 'windowWeeks'],
		message: 'The outcome week must be week 25 or earlier'
	});

export type ProgramDef = z.infer<typeof ProgramDefSchema>;

export interface Qualified {
	/** Index into the people array. */
	person: number;
	heldOut: boolean;
	outcome: boolean;
}

export type Program = ProgramDef & { qualified: Qualified[] };

export interface Lab {
	people: Person[];
	programs: Program[];
}

export function parseProgramDef(
	input: unknown
): { ok: true; def: ProgramDef } | { ok: false; message: string } {
	const result = ProgramDefSchema.safeParse(input);
	if (result.success) return { ok: true, def: result.data };
	const issue = result.error.issues[0];
	return { ok: false, message: `${issue.path.join('.')}: ${issue.message}` };
}

/** The public rule for who a program is aimed at. */
export function qualifies(person: Person, def: ProgramDef): boolean {
	const { week, lookbackWeeks, maxActiveDays } = def.trigger;
	if (person.joinWeek > week - lookbackWeeks) return false;
	if (def.segment.plan !== 'any' && def.segment.plan !== person.plan) return false;
	if (def.segment.region !== 'any' && def.segment.region !== person.region) return false;
	let days = 0;
	for (let w = week - lookbackWeeks; w < week; w += 1) days += person.activity[w];
	return days <= maxActiveDays;
}
