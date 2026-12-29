// What each program really did, in whole per mille of outcome rate. Only the generator reads this file.
export const PROGRAM_TRUTH: Readonly<Record<string, number>> = {
	PG01: 0,
	PG02: 25,
	PG03: 0,
	PG04: 80,
	PG05: 15,
	PG06: 0,
	PG07: -60,
	PG08: 30,
	PG09: 100,
	PG10: 20,
	PG11: 0,
	PG12: 40
};

const NONZERO = [-80, -40, -20, 20, 40, 80];

// The 600 simulated programs: the first 300 do nothing, the rest cycle through six sizes.
export const SIM_TRUTH: readonly number[] = Array.from({ length: 600 }, (_, k) =>
	k < 300 ? 0 : NONZERO[k % 6]
);
