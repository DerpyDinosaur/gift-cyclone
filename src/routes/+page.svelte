<script lang="ts">
	import { settings as settings_state, type RolledPower } from './state.svelte';
	import Cyclone from '$lib/components/Cyclone.svelte';
	import Settings from '$lib/components/Settings.svelte';
	import SettingsIcon from '@lucide/svelte/icons/settings-2';

	let spin = $state(false);
	let settings = $state(false);

	let selectedPerson = $state('');
	let selectedPower = $state<RolledPower | null>(null);

	const close_cyclone = () => (spin = false);
	const close_settings = () => (settings = false);

	function spin_cyclone() {
		if (settings || spin) return;
		if (settings_state.participants.length === 0) return; // everyone's been drawn

		// Draw the name first so the tier odds use the right position in the circle
		selectedPerson = settings_state.participant;
		selectedPower = settings_state.rollPower();
		spin = true;
	}

	function onKeyDown(e: KeyboardEvent) {
		if (settings) return;
		if (e.code === 'Space') {
			e.preventDefault();
			spin_cyclone();
		}
	}
</script>

<svelte:window onkeydown={onKeyDown} />

{#if spin}
	<Cyclone name={selectedPerson} power={selectedPower} lastPower={settings_state.lastPower} close={close_cyclone} />
{/if}

{#if settings}
	<Settings close={close_settings} />
{/if}

<section
	class="mx-auto h-full min-h-[66vh] flex flex-col items-center justify-center gap-y-20 z-10"
>
	<header class="flex gap-4 flex-col justify-center items-center text-white">
		<h1 class="text-8xl text-shadow-[2px_2px_3px_#000]">Gift Cyclone</h1>
		<p class="text-2xl text-shadow-[2px_2px_3px_#000]">Spin the cyclone if you dare!</p>
	</header>

	<div class="flex gap-8 justify-center items-center">
		<button
			onclick={spin_cyclone}
			class="brutal-btn px-2.5! flex justify-center items-center gap-2"
		>
			<kbd class="px-2 rounded-md bg-cream">Space</kbd>
			<span>Spin the cyclone</span>
		</button>

		<button
			onclick={() => (settings = true)}
			class="brutal-btn px-2.5! flex justify-center items-center gap-2"
		>
			<SettingsIcon />
			Settings
		</button>
	</div>
</section>
