import type { ProgramDef } from '#lib/core/program.ts';

type Row = [
	id: string,
	name: string,
	touch: string,
	plan: ProgramDef['segment']['plan'],
	region: ProgramDef['segment']['region'],
	week: number,
	lookbackWeeks: number,
	maxActiveDays: number,
	windowWeeks: number
];

// Invented programs. None of them was run at any organisation.
const ROWS: Row[] = [
	['PG01', 'Quiet-fortnight nudge', 'One email listing what changed since the last visit', 'any', 'any', 14, 2, 2, 2],
	['PG02', 'Free-plan check-in', 'One in-app message offering a setup call', 'free', 'any', 15, 2, 1, 3],
	['PG03', 'Team-plan how-to series', 'Three short how-to emails over one week', 'team', 'any', 16, 3, 3, 4],
	['PG04', 'Business-plan account review', 'Invitation to a 20-minute account review', 'business', 'any', 17, 4, 4, 4],
	['PG05', 'North meetup invitation', 'Invitation to a local meetup', 'any', 'north', 14, 2, 0, 2],
	['PG06', 'South reminder text', 'One reminder text message', 'any', 'south', 18, 1, 0, 1],
	['PG07', 'East tips digest', 'A tips digest twice a week for two weeks', 'any', 'east', 19, 3, 2, 3],
	['PG08', 'West two-question survey', 'A two-question survey about what got in the way', 'any', 'west', 20, 2, 1, 2],
	['PG09', 'Lapsing-member call', 'One phone call from a volunteer', 'any', 'any', 16, 4, 0, 4],
	['PG10', 'Refresher session offer', 'Offer of a free 30-minute refresher session', 'any', 'any', 18, 3, 4, 3],
	['PG11', 'Peer-mentor match', 'Introduction to a peer mentor', 'free', 'any', 20, 2, 2, 4],
	['PG12', 'Last-week reminder', 'One reminder sent after a week with no activity', 'any', 'any', 21, 1, 0, 2]
];

export const PROGRAM_DEFS: ProgramDef[] = ROWS.map(
	([id, name, touch, plan, region, week, lookbackWeeks, maxActiveDays, windowWeeks]) => ({
		id,
		name,
		touch,
		segment: { plan, region },
		trigger: { week, lookbackWeeks, maxActiveDays },
		outcome: { name: 'Active in the outcome week', windowWeeks }
	})
);
