<script lang="ts">
	import HandIcon from '@lucide/svelte/icons/hand';
	import WandIcon from '@lucide/svelte/icons/wand-sparkles';
	import { onMount } from 'svelte';
	import { blur, scale } from 'svelte/transition';
	import type { RolledPower } from '../../routes/state.svelte';

	let {
		name,
		power,
		lastPower,
		close = $bindable()
	}: {
		name: string;
		power: RolledPower | null;
		lastPower: RolledPower | null;
		close: VoidFunction;
	} = $props();

	let card = $state<HTMLDivElement | null>(null);
	let display_participant = $state('Spinning...');
	let revealed = $state<RolledPower | null>(null);

	let tier = $derived(revealed?.rarity.toLowerCase() ?? '');

	onMount(() => {
		card!.classList.add('animate-cyclone');
		const timer = setTimeout(() => {
			display_participant = name;
			revealed = power;
			card!.classList.remove('animate-cyclone');
		}, 1600);
		return () => clearTimeout(timer);
	});

	function onKeyDown(e: KeyboardEvent) {
		if (e.code === 'Escape') {
			e.preventDefault();
			close();
		}
	}
</script>

<svelte:window onkeydown={onKeyDown} />

<button
	onclick={close}
	aria-label="close cyclone"
	class="fixed top-0 left-0 w-full h-full bg-black/20 backdrop-blur-md z-20"
></button>

<section class="fixed top-1/2 left-1/2 -translate-1/2 w-95 h-120 perspective-distant z-20">
	<div class="relative w-full h-full transition duration-500 transform-3d" bind:this={card}>
		<!-- Front -->
		<div
			class="absolute w-full h-full flex flex-col gap-6 backface-hidden brutal-card power-card {tier}"
		>
			<h1 class="relative w-auto h-16 flex items-center justify-center text-6xl">
				{#key display_participant}
					<span transition:blur class="absolute w-full h-full text-center">
						{display_participant || 'Gift Cyclone'}
					</span>
				{/key}
			</h1>

			<div class="flex flex-col gap-y-2">
				<h2 class="flex gap-x-4 justify-start items-center text-5xl">
					Magic<span><WandIcon class="size-[0.5em]" /></span>
				</h2>

				{#if revealed}
					<div in:scale={{ start: 0.6, duration: 300 }} class="flex flex-col gap-y-2">
						<div class="flex items-center gap-x-2">
							<span class="brutal-chip tier-chip {tier}">{revealed.rarity}</span>
							<strong class="text-xl">{revealed.name}</strong>
						</div>
						<p>{revealed.text}</p>
						{#if revealed?.name === 'Mirror'}
							<p class="italic">
								Copies: {power?.mirrors ? power.mirrors.label : 'Decide what power you get'}
							</p>
						{/if}
					</div>
				{:else}
					<p>spinning...</p>
				{/if}
			</div>

			<div>
				<h2 class="flex gap-x-4 justify-start items-center text-5xl">
					Choice<span><HandIcon class="size-[0.5em]" /></span>
				</h2>
				<p>Choose one of the following</p>
				<ul class="pl-8 list-decimal">
					<li>Cast your magic spell</li>
					<li>Open your present (Most magic doesn't work on opened presents)</li>
				</ul>
			</div>
		</div>

		<!-- Back -->
		<div
			class="absolute w-full h-full flex justify-center items-center rotate-y-180 backface-hidden brutal-card"
		>
			<h1 class="inline-block w-full h-16 text-6xl text-center text-gold">Gift Cyclone</h1>
		</div>
	</div>
</section>
