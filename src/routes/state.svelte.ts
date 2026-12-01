export type Rarity = 'Normal' | 'Rare' | 'Legendary';

export const RARITIES: readonly Rarity[] = ['Normal', 'Rare', 'Legendary'];

export type Power = {
	name: string;
	tiers: Partial<Record<Rarity, string>>;
};

export type RolledPower = {
	name: string;
	rarity: Rarity;
	text: string;
	label: string;
	// For Mirror, last power used
	mirrors?: RolledPower | null;
};

type Weights = Record<Rarity, number>;

const START_WEIGHTS: Weights = { Normal: 70, Rare: 25, Legendary: 5 };
const END_WEIGHTS: Weights = { Normal: 40, Rare: 40, Legendary: 20 };
const DEFAULT_POWERS: Power[] = [
	{
		name: 'Cyclone',
		tiers: {
			Normal: 'All presents shift 1 place clockwise',
			Rare: 'All presents shift 2 places clockwise',
			Legendary: 'All presents shift 3 places clockwise, opened presents too'
		}
	},
	{
		name: 'Reverse Cyclone',
		tiers: {
			Normal: 'All presents shift 1 place anti-clockwise',
			Rare: 'All presents shift 2 places anti-clockwise',
			Legendary: 'All presents shift 3 places anti-clockwise, opened presents too'
		}
	},
	{
		name: 'Round Robin',
		tiers: {
			Normal: 'Pick three people who must exchange presents with each other',
			Rare: 'Pick four people who must exchange presents with each other',
			Legendary: 'Pick three people who must exchange presents with each other, opened presents too'
		}
	},
	{
		name: 'Mistletoe',
		tiers: {
			Normal: 'Swap with the person directly across the circle',
			Rare: 'Pick two other people to swap with each other',
			Legendary: 'Everyone swaps with the person directly across, opened presents too'
		}
	},
	{
		name: 'I AM GRINCH',
		tiers: {
			Normal: 'Swap with any unopened present',
			Rare: 'Swap with any present, even if yours or theirs is opened',
			Legendary: 'Open someone\'s present and yours, keep the one you want. Both can still be moved once'
		}
	},
	{
		name: 'Mirror',
		tiers: {
			Normal: 'Copy the last ability that was used, at Normal strength',
			Rare: 'Copy the last ability that was used, at its original tier',
			Legendary: 'Copy the last ability that was used, at its original tier, twice'
		}
	},
	{
		name: 'Un-Christmas',
		tiers: {
			Normal: 'Prevent an ability anytime once (Normal tier only)',
			Rare: 'Prevent an ability anytime once (any tier)',
			Legendary: 'Prevent any ability anytime once'
		}
	},
	{
		name: 'Snowstorm',
		tiers: {
			Legendary: 'Everyone passes their present to a random person'
		}
	}
];

function randomIndex(length: number) {
	return Math.floor(Math.random() * length);
}

class Settings {
	#participants = $state<string[]>([]);
	#total = $state(0);
	#powers = $state<Power[]>(structuredClone(DEFAULT_POWERS));
  #lastPower = $state<RolledPower | null>(null);

	usePower(p: RolledPower) {
		this.#lastPower = p.name === 'Mirror' ? (p.mirrors ?? null) : p;
	}

	select_random(arr: string[]) {
		if (arr.length === 0) return '';
		const selected = arr.splice(randomIndex(arr.length), 1)[0];
		return selected;
	}

	get participant() {
		return this.select_random(this.#participants);
	}
	set participant(value: string) {
		if (this.#participants.includes(value)) return;
		this.#participants.push(value);
		this.#total++;
	}

	get participants() {
		return this.#participants;
	}
	set participants(value: string[]) {
		this.#participants = value;
		this.#total = value.length;
	}

	get total() {
		return this.#total;
	}

	get drawn() {
		return Math.max(0, this.#total - this.#participants.length);
	}

	get progress() {
		if (this.#total <= 1) return 0;
		const p = (this.drawn - 1) / (this.#total - 1);
		return Math.min(1, Math.max(0, p));
	}

	get odds(): Weights {
		const t = this.progress;
		const odds = {} as Weights;
		for (const r of RARITIES) {
			odds[r] = START_WEIGHTS[r] + (END_WEIGHTS[r] - START_WEIGHTS[r]) * t;
		}
		return odds;
	}

	rollRarity(): Rarity {
		const odds = this.odds;
		const available = RARITIES.filter((r) => this.#powers.some((p) => p.tiers[r]));
		if (available.length === 0) return 'Normal';

		const sum = available.reduce((acc, r) => acc + odds[r], 0);
		let roll = Math.random() * sum;
		for (const r of available) {
			roll -= odds[r];
			if (roll < 0) return r;
		}
		return available[available.length - 1];
	}

	rollPower(): RolledPower | null {
		const rarity = this.rollRarity();
		const pool = this.#powers.filter((p) => p.tiers[rarity]);
		if (pool.length === 0) return null;

		const power = pool[randomIndex(pool.length)];
		const text = power.tiers[rarity]!;
		const rolled: RolledPower = {
			name: power.name,
			rarity,
			text,
			label: `${power.name}: ${text}`
    };
		rolled.mirrors = this.#lastPower
		this.#lastPower = rolled;
		return rolled;
	}

	get lastPower() {
		return this.#lastPower;
	}

	get power(): string {
		return this.rollPower()?.label ?? '';
	}
	set power(value: Power) {
		if (this.#powers.some((p) => p.name === value.name)) return;
		this.#powers.push(value);
	}

	get powers() {
		return this.#powers;
	}
	set powers(value: Power[]) {
		this.#powers = value;
	}

	resetPowers() {
		this.#powers = structuredClone(DEFAULT_POWERS);
	}
}

export const settings = new Settings();
