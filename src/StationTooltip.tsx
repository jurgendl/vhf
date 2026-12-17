import {Box, Tooltip, Typography} from '@mui/material'
import type {ReactElement} from 'react'
import {parseStation} from './foodStats.ts'
import {cauldronUpgrades, stationInfo, type StationInfo} from './stationInfo.ts'

/** Biome, where it's made and its materials, one per line. */
function InfoLines({info}: {info: StationInfo}) {
	return (
		<>
			<div>Biome: {info.biome}</div>
			<div>At: {info.at}</div>
			{info.materials.length > 0 && <div>Materials: {info.materials.join(', ')}</div>}
		</>
	)
}

/**
 * Wraps a station pill (e.g. "cauldron lvl 3") in a tooltip with where the station comes from (see stationInfo.ts),
 * plus, for a cauldron level, every upgrade up to that level. `hint` adds a last line, e.g. what clicking does.
 * Stations without info and without a hint get no tooltip.
 */
export function StationTooltip({station, hint, children}: {station: string; hint?: string; children: ReactElement}) {
	const {name, level} = parseStation(station)
	const info = stationInfo[name]
	const upgrades = Array.from({length: Math.max(0, level - 1)}, (_, i) => [i + 2, cauldronUpgrades[i + 2]] as const)
		.filter(([, upgrade]) => upgrade != null)
	if (!info && !hint) return children

	const title = (
		<Box sx={{display: 'grid', gap: 0.75}}>
			{info && (
				<div>
					<Typography variant="subtitle2" component="div">
						{info.name}
						{level > 0 && ` lvl ${level}`}
					</Typography>
					<InfoLines info={info} />
				</div>
			)}
			{upgrades.length > 0 && (
				<div>
					<Typography variant="subtitle2" component="div">Upgrades</Typography>
					{upgrades.map(([upgradeLevel, upgrade]) => (
						<div key={upgradeLevel}>
							lvl {upgradeLevel} {upgrade.name}: {upgrade.biome} · {upgrade.at} · {upgrade.materials.join(', ')}
						</div>
					))}
				</div>
			)}
			{hint && <Box component="div" sx={{fontStyle: 'italic'}}>{hint}</Box>}
		</Box>
	)
	return (
		// Wider than the default 300px, so an upgrade mostly fits on one line.
		<Tooltip title={title} enterDelay={300} arrow slotProps={{tooltip: {sx: {maxWidth: 480}}}}>
			{children}
		</Tooltip>
	)
}
