<script lang="ts">
	import { LAB } from '#lib/data/lab.ts';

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
	Twelve invented programs aimed at people in a quiet spell, and the invented population they were
	aimed at.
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
