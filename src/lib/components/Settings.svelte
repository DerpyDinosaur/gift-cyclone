<script lang="ts">
	import { onMount } from 'svelte';
	import { settings, RARITIES, type Power, type Rarity } from '../../routes/state.svelte';
	let { close = $bindable() } = $props();

	let participants_string = $state('');
	let powers_string = $state('');

	const split_newline = (raw: string) =>
		raw !== '' ? raw.split(/\r?\n/g).filter((line: string) => line.trim() !== '') : [];

	/**
	 * One power per line: "Name | Normal text | Rare text | Legendary text".
	 * Leave a tier empty to skip it, e.g. "Snowstorm | | | Everyone passes...".
	 * A plain "Name: text" line uses the same text at every tier.
	 */
	function line_to_power(line: string): Power | null {
		if (line.includes('|')) {
			const [name, ...texts] = line.split('|').map((s) => s.trim());
			if (!name) return null;
			const tiers: Power['tiers'] = {};
			RARITIES.forEach((r, i) => {
				if (texts[i]) tiers[r] = texts[i];
			});
			return Object.keys(tiers).length ? { name, tiers } : null;
		}
		const at = line.indexOf(':');
		const name = (at === -1 ? line : line.slice(0, at)).trim();
		const text = at === -1 ? '' : line.slice(at + 1).trim();
		if (!name) return null;
		return { name, tiers: { Normal: text, Rare: text, Legendary: text } };
	}

	function power_to_line(power: Power) {
		return [power.name, ...RARITIES.map((r) => power.tiers[r] ?? '')].join(' | ');
	}

	let participants = $derived(split_newline(participants_string));
	let powers = $derived(
		split_newline(powers_string)
			.map(line_to_power)
			.filter((p): p is Power => p !== null)
	);

	const tier_class: Record<Rarity, string> = {
		Normal: 'bg-neutral-100 border-black/10',
		Rare: 'bg-sky-100 border-sky-400',
		Legendary: 'bg-amber-100 border-amber-400'
	};

	function handle_keyboard(e: KeyboardEvent) {
		if (e.code === 'Escape') {
			e.preventDefault();
			close();
		}
	}

	function handle_submit() {
		settings.participants = participants;
		settings.powers = powers;
		close();
	}

	function handle_reset_powers() {
		settings.resetPowers();
		powers_string = settings.powers.map(power_to_line).join('\n');
	}

	onMount(() => {
		participants_string = settings.participants.join('\n');
		powers_string = settings.powers.map(power_to_line).join('\n');
	});
</script>

<svelte:window onkeydown={handle_keyboard} />

<button
	onclick={close}
	aria-label="close settings"
	class="fixed top-0 left-0 w-full h-full bg-black/20 backdrop-blur-md z-20"
></button>

<section class="p-4 fixed top-1/2 left-1/2 -translate-1/2 w-1/2 flex flex-col justify-center items-center gap-4 border border-black/20 rounded-xl shadow-xl bg-white z-20 brutal-card">
	<header>
		<h1 class="text-5xl">Settings</h1>
	</header>

	<div class="w-full grid grid-cols-2 grid-rows-[auto_1fr] gap-x-6">
		<h2 class="mb-4 text-4xl col-span-2">Participants</h2>

		<textarea
			bind:value={participants_string}
			class="brutal-input"
		></textarea>

		<div
			class="mr-2 p-2 w-full max-h-50 overflow-y-scroll flex gap-4 justify-start items-start flex-wrap border-2 rounded-lg bg-white"
		>
			{#each participants as participant (participant)}
				<div class="px-2 py-1 rounded-md bg-neutral-100 border border-black/10 shadow-md">
					{participant}
				</div>
			{/each}
		</div>
	</div>

	<div class="w-full grid grid-cols-2 grid-rows-[auto_auto_1fr] gap-x-6">
		<h2 class="text-4xl col-span-2">Powers</h2>
		<p class="mb-4 text-sm text-black/60 col-span-2">
			One per line: <code>Name | Normal | Rare | Legendary</code>. Leave a tier empty to skip it.
		</p>

		<textarea
			bind:value={powers_string}
			wrap="off"
			class="brutal-input p-4 w-full max-h-60 font-mono text-sm border border-black/10 rounded-md shadow-md focus:outline-1 focus:outline-amber-400"
		></textarea>

		<div
			class="mr-2 p-2 w-full max-h-50 overflow-y-scroll flex gap-4 justify-start items-start flex-wrap border-2 rounded-lg bg-white"
		>
			{#each powers as power (power.name)}
				<div class="px-2 py-1 w-full rounded-md bg-white border border-black/10 shadow-md">
					<strong>{power.name}</strong>
					<div class="mt-1 flex flex-wrap gap-1 text-sm">
						{#each RARITIES as rarity (rarity)}
							{#if power.tiers[rarity]}
								<span class="px-1.5 py-0.5 rounded border {tier_class[rarity]}" title={power.tiers[rarity]}>
									{rarity}
								</span>
							{/if}
						{/each}
					</div>
				</div>
			{/each}
		</div>
	</div>

	<div class="flex gap-4">
		<button onclick={handle_reset_powers} class="brutal-btn"
			>Reset powers</button
		>
		<button onclick={handle_submit} class="brutal-btn"
			>Submit</button
		>
	</div>
</section>
