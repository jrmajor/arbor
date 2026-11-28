import type { Person, ShowPersonResource, YearRange } from '@/types/resources/people';

// how many years a bar fades over when its birth or death year is unknown
const unknownFade = 40;

export type RowPerson = Pick<Extract<Person, { visible: true }>, 'id' | 'name' | 'familyName' | 'lastName' | 'isDead' | 'birthYears' | 'deathYears'>;

/**
 * A bar end fades between `from` and `to`, which are equal for exact years.
 * Years are fractional, so an exact year sits in the middle of its interval.
 */
type Edge = { from: number, to: number };

export type Marker = {
	key: string;
	type: 'marriage' | 'divorce';
	at: number;
	years: YearRange;
};

export type Row = {
	key: string;
	person: RowPerson;
	current: boolean;
	start: Edge;
	end: Edge;
	alive: boolean;
	birth: YearRange | null;
	markers: Marker[];
};

export type Group = {
	key: string;
	label: string | null;
	rows: Row[];
};

export type Timeline = {
	groups: Group[];
	min: number;
	max: number;
	// the current date, when anyone in the timeline is alive
	now: number | null;
};

export function buildTimeline(person: ShowPersonResource, now: Date): Timeline {
	const year = now.getFullYear() + (dayOfYear(now) / 365);

	const markers = new Map<number, Marker[]>();
	function addMarkers(id: number, list: Marker[]) {
		markers.set(id, [...markers.get(id) ?? [], ...list]);
	}

	for (const marriage of person.marriages) {
		if (!marriage.visible) continue;
		const list: Marker[] = [];
		if (marriage.startYears) list.push(marker(`marriage-${marriage.id}`, 'marriage', marriage.startYears));
		if (marriage.divorceYears) list.push(marker(`divorce-${marriage.id}`, 'divorce', marriage.divorceYears));

		addMarkers(person.id, list);
		addMarkers(marriage.partner.id, list);
	}

	function row(group: string, p: RowPerson, current = false): Row | null {
		const { birthYears: birth, deathYears: death } = p;
		if (!birth && !death) return null;

		const alive = !p.isDead && !death && birth !== null;

		let start = birth ? edge(birth) : null;
		// a birth this year may sit past today, where the chart ends
		if (start && alive) start = { from: Math.min(start.from, year), to: Math.min(start.to, year) };
		let end = death ? edge(death) : alive ? { from: year, to: year } : null;

		// at least one of them is known
		start ??= { from: end!.from - unknownFade, to: end!.from };
		end ??= { from: start.to, to: start.to + unknownFade };

		return {
			key: `${group}-${p.id}`,
			person: p,
			current,
			start,
			end,
			alive,
			birth,
			markers: markers.get(p.id) ?? [],
		};
	}

	// people can appear more than once, e.g. a partner married twice
	// or a grandparent shared by related parents
	function rows(group: string, people: Person[]) {
		return people
			.filter((p, i) => people.findIndex((other) => other.id === p.id) === i)
			.filter((p) => p.visible)
			.map((p) => row(group, p))
			.filter((r) => r !== null);
	}

	// half-siblings join full siblings in birth order, with unknown years first.
	// the sort is stable, so siblings born in the same year keep their order
	// and the person follows them, as on the backend
	const self = row('siblings', person, true);
	const siblings = [
		...rows('siblings', [...person.siblings, ...person.siblingsFather, ...person.siblingsMother]),
		...self ? [self] : [],
	].sort((a, b) => (a.birth?.[0] ?? 0) - (b.birth?.[0] ?? 0));

	const parents = [person.father, person.mother].filter((p) => p !== null);

	const groups: Group[] = [
		{
			key: 'grandparents',
			label: 'people.grandparents',
			rows: rows('grandparents', parents.flatMap((p) => [p.father, p.mother]).filter((p) => p !== null)),
		},
		{
			key: 'parents',
			label: 'people.parents',
			rows: rows('parents', parents),
		},
		{
			key: 'siblings',
			label: siblings.length > (self ? 1 : 0) ? 'people.siblings' : null,
			rows: siblings,
		},
		{
			key: 'marriages',
			label: 'people.marriages',
			// a partner married more than once gets one row, with markers for every marriage
			rows: rows('marriages', person.marriages.filter((m) => m.visible).map((m) => m.partner)),
		},
		{
			key: 'children',
			label: 'people.children',
			rows: rows('children', person.children),
		},
		{
			key: 'grandchildren',
			label: 'people.grandchildren',
			rows: rows('grandchildren', person.grandchildren),
		},
	].filter((group) => group.rows.length);

	const all = groups.flatMap((group) => group.rows);

	const today = all.some((r) => r.alive) ? year : null;

	return {
		groups,
		min: Math.min(...all.map((r) => r.start.from), ...all.flatMap((r) => r.markers.map((m) => m.years[0]))),
		max: today ?? Math.max(...all.map((r) => r.end.to), ...all.flatMap((r) => r.markers.map((m) => m.years[1] + 1))),
		now: today,
	};
}

/**
 * The age at a year, as a range when the birth year is uncertain,
 * or null outside the part of the bar where the person may have lived.
 */
export function ageAt(row: Row, at: number): string | null {
	if (!row.birth || at < row.birth[0] || at > (row.alive ? row.end.from : row.end.to)) return null;

	const year = Math.floor(at);
	const lo = Math.max(0, year - row.birth[1]);
	const hi = Math.max(0, year - row.birth[0]);

	return lo === hi ? `${lo}` : `${lo}–${hi}`;
}

export function formatYears(years: YearRange) {
	const [from, to] = years;
	return from === to ? `${from}` : `${from}–${to}`;
}

function edge(years: YearRange): Edge {
	const [from, to] = years;
	return from === to ? { from: from + 0.5, to: from + 0.5 } : { from, to: to + 1 };
}

function marker(key: string, type: Marker['type'], years: YearRange): Marker {
	return { key, type, at: (years[0] + years[1] + 1) / 2, years };
}

function dayOfYear(date: Date) {
	return (date.getTime() - new Date(date.getFullYear(), 0, 1).getTime()) / 86_400_000;
}
