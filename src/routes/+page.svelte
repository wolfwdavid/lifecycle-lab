<script lang="ts">
	import { counts, holdout, statusText } from '#lib/core/measure.ts';
	import { LAB } from '#lib/data/lab.ts';

	let picked = $state('');
	let form: HTMLFormElement;
	// Set after hydration, so a test or a script knows the select is live.
	$effect(() => {
		form.dataset.ready = '';
	});

	const program = $derived(LAB.programs.find((candidate) => candidate.id === picked));
	const c = $derived(program ? counts(program) : undefined);
	const m = $derived(c ? holdout(c.reached, c.heldOut) : undefined);

	function pct(value: number | null): string {
		return value === null ? 'not defined' : value.toFixed(1) + '%';
	}

	function signed(value: number): string {
		return (value > 0 ? '+' : '') + value.toFixed(1);
	}

	const sample = LAB.people.slice(0, 10);

	function plural(n: number, word: string): string {
		return `${n} ${word}${n === 1 ? '' : 's'}`;
	}
</script>

<svelte:head>
	<title>lifecycle-lab</title>
</svelte:head>

<h1>lifecycle-lab</h1>

<p>
	Twelve invented programs aimed at people in a quiet spell. Pick one to read who it reached, who
	was held out at random, and what the held-out group says it did.
</p>

<p>All data on this page is invented.</p>

<p>
	People are ids only, with no names or contact details, and no program here was run at any
	organisation.
</p>

<!-- Focusable so the keyboard can scroll it when it is wider than the screen. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="scroll" role="region" tabindex="0" aria-labelledby="programs-caption">
	<table>
		<caption id="programs-caption">Programs</caption>
		<thead>
			<tr>
				<th scope="col">Id</th>
				<th scope="col">Program</th>
				<th scope="col">Segment</th>
				<th scope="col">Trigger</th>
				<th scope="col">Touch</th>
				<th scope="col">Outcome</th>
			</tr>
		</thead>
		<tbody>
			{#each LAB.programs as program (program.id)}
				<tr>
					<th scope="row">{program.id}</th>
					<td>{program.name}</td>
					<td>Plan: {program.segment.plan}; region: {program.segment.region}</td>
					<td>
						In week {program.trigger.week}: at most {plural(
							program.trigger.maxActiveDays,
							'active day'
						)} in the {plural(program.trigger.lookbackWeeks, 'week')} before
					</td>
					<td>{program.touch}</td>
					<td>
						Active in week {program.trigger.week + program.outcome.windowWeeks} ({plural(
							program.outcome.windowWeeks,
							'week'
						)} after the touch)
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<p>Every qualifying person had a 1 in 5 chance of being held out and not touched.</p>

<h2>Pick a program</h2>

<form bind:this={form} onsubmit={(event) => event.preventDefault()}>
	<label for="program">Program</label>
	<select id="program" bind:value={picked}>
		<option value="">Choose a program</option>
		{#each LAB.programs as option (option.id)}
			<option value={option.id}>{option.id} {option.name}</option>
		{/each}
	</select>
</form>

<p role="status">{program && c && m ? statusText(program, c, m) : ''}</p>

{#if program && c && m}
	<div class="scroll">
		<table>
			<caption>Who the program reached</caption>
			<thead>
				<tr>
					<th scope="col">Group</th>
					<th scope="col">People</th>
				</tr>
			</thead>
			<tbody>
				<tr>
					<th scope="row">Qualify</th>
					<td>{c.qualified}</td>
				</tr>
				<tr>
					<th scope="row">Reached</th>
					<td>{c.reached.people}</td>
				</tr>
				<tr>
					<th scope="row">Held out</th>
					<td>{c.heldOut.people}</td>
				</tr>
			</tbody>
		</table>
	</div>

	<div class="scroll">
		<table>
			<caption>Holdout measurement</caption>
			<thead>
				<tr>
					<th scope="col">Group</th>
					<th scope="col">People</th>
					<th scope="col">With the outcome</th>
					<th scope="col">Outcome rate</th>
				</tr>
			</thead>
			<tbody>
				<tr>
					<th scope="row">Reached</th>
					<td>{m.reached.people}</td>
					<td>{m.reached.withOutcome}</td>
					<td>{pct(m.reached.ratePct)}</td>
				</tr>
				<tr>
					<th scope="row">Held out</th>
					<td>{m.heldOut.people}</td>
					<td>{m.heldOut.withOutcome}</td>
					<td>{pct(m.heldOut.ratePct)}</td>
				</tr>
			</tbody>
		</table>
	</div>

	{#if m.diffPp !== null && m.lowerPp !== null && m.upperPp !== null}
		<p>
			{`Difference (reached minus held out): ${signed(m.diffPp)} percentage points, 95% confidence interval ${m.lowerPp.toFixed(1)} to ${m.upperPp.toFixed(1)}.`}
		</p>
	{:else}
		<p>Difference: not defined. {m.reason}</p>
	{/if}

	<p>Verdict: <strong data-verdict>{m.verdict}</strong></p>

	<p>
		The verdict is worked when the whole interval is above zero, did harm when it is all below
		zero, and otherwise no detectable effect. The interval uses a normal approximation with
		critical value 1.96.
	</p>
{/if}

<!-- Focusable so the keyboard can scroll it when it is wider than the screen. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="scroll" role="region" tabindex="0" aria-labelledby="people-caption">
	<table>
		<caption id="people-caption">People (first 10 of 6000)</caption>
		<thead>
			<tr>
				<th scope="col">Id</th>
				<th scope="col">Joined in week</th>
				<th scope="col">Plan</th>
				<th scope="col">Region</th>
				<th scope="col">Active days over 26 weeks</th>
			</tr>
		</thead>
		<tbody>
			{#each sample as person (person.id)}
				<tr>
					<th scope="row">{person.id}</th>
					<td>{person.joinWeek}</td>
					<td>{person.plan}</td>
					<td>{person.region}</td>
					<td>{person.activity.join(' ')}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
