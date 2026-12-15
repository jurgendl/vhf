import type {FilterModel} from 'ag-grid-community'

/** The choices that are remembered in the browser between visits. */
export interface Settings {
	/** The Foods grid's column filters. */
	filterModel: FilterModel | null
	/** The unticked resources on the Resources tab. */
	excludedResources: string[]
	showMead: boolean
	showFeast: boolean
}

export const defaultSettings: Settings = {
	filterModel: null,
	excludedResources: [],
	showMead: false,
	showFeast: false,
}

/** localStorage key holding the settings as JSON. The light/dark choice has its own key, see App.tsx. */
const SETTINGS_KEY = 'vhf-settings'

/** Whether `key` still has its default value, so it needn't be stored. */
function isDefault<K extends keyof Settings>(key: K, value: Settings[K]): boolean {
	if (Array.isArray(value)) return value.length === 0
	if (value != null && typeof value === 'object') return Object.keys(value).length === 0
	return value === defaultSettings[key]
}

/** The remembered settings, with defaults for anything not stored (or stored by an older version). */
export function loadSettings(): Settings {
	try {
		const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<Settings>
		return {
			filterModel: stored.filterModel ?? null,
			excludedResources: Array.isArray(stored.excludedResources) ? stored.excludedResources : [],
			showMead: stored.showMead === true,
			showFeast: stored.showFeast === true,
		}
	} catch {
		return {...defaultSettings}
	}
}

/**
 * Remembers the given settings, keeping the other stored ones.
 * Settings back at their default are left out, and nothing is stored when they all are.
 */
export function saveSettings(changes: Partial<Settings>): void {
	const merged: Settings = {...loadSettings(), ...changes}
	const toStore = Object.fromEntries(
		(Object.keys(merged) as (keyof Settings)[])
			.filter((key) => !isDefault(key, merged[key]))
			.map((key) => [key, merged[key]]),
	)
	if (Object.keys(toStore).length === 0) localStorage.removeItem(SETTINGS_KEY)
	else localStorage.setItem(SETTINGS_KEY, JSON.stringify(toStore))
}

/** Forgets every remembered setting (not the light/dark choice). */
export function clearSettings(): void {
	localStorage.removeItem(SETTINGS_KEY)
}
