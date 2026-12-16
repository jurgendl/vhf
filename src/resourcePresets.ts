import {compareText} from './foodStats.ts'

/** A named resource selection on the Resources tab, saved in the browser. */
export interface ResourcePreset {
	name: string
	/**
	 * The unticked resources. The unticked ones are kept (not the ticked ones),
	 * so resources added to the data later are ticked when the preset is restored.
	 */
	excludedResources: string[]
}

/**
 * localStorage key holding the presets as a JSON array.
 * Separate from `vhf-settings`, so Reset doesn't delete them.
 */
const PRESETS_KEY = 'vhf-resource-presets'

/** The saved presets, sorted by name; an empty list when nothing (valid) is stored. */
export function loadResourcePresets(): ResourcePreset[] {
	try {
		const stored: unknown = JSON.parse(localStorage.getItem(PRESETS_KEY) ?? '[]')
		if (!Array.isArray(stored)) return []
		return stored
			.filter(
				(preset): preset is ResourcePreset =>
					typeof preset?.name === 'string' && Array.isArray(preset.excludedResources),
			)
			.sort((a, b) => compareText(a.name, b.name))
	} catch {
		return []
	}
}

/** Stores `presets` (sorted by name) and returns them; removes the key when there are none. */
function storeResourcePresets(presets: ResourcePreset[]): ResourcePreset[] {
	const sorted = [...presets].sort((a, b) => compareText(a.name, b.name))
	if (sorted.length === 0) localStorage.removeItem(PRESETS_KEY)
	else localStorage.setItem(PRESETS_KEY, JSON.stringify(sorted))
	return sorted
}

/** Whether two preset names are the same, ignoring case and surrounding spaces. */
export function isSamePresetName(a: string, b: string): boolean {
	return compareText(a.trim(), b.trim()) === 0
}

/** Saves a preset, replacing the one with the same name (ignoring case); returns all presets. */
export function saveResourcePreset(name: string, excludedResources: Iterable<string>): ResourcePreset[] {
	const preset: ResourcePreset = {name: name.trim(), excludedResources: [...excludedResources].sort(compareText)}
	return storeResourcePresets([
		...loadResourcePresets().filter((p) => !isSamePresetName(p.name, preset.name)),
		preset,
	])
}

/** Deletes the preset with this name; returns the remaining presets. */
export function deleteResourcePreset(name: string): ResourcePreset[] {
	return storeResourcePresets(loadResourcePresets().filter((p) => !isSamePresetName(p.name, name)))
}
