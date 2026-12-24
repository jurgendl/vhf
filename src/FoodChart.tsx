import {axisClasses} from '@mui/x-charts/ChartsAxis'
import {LineChart, lineClasses} from '@mui/x-charts/LineChart'
import {useMemo} from 'react'
import {formatNumber, statCurve} from './foodStats.ts'
import type {Food} from './types/valheim-food.ts'

/** Colour of the HP/s line, also used for its (right) axis so it's clear which axis the line belongs to. */
const regenColor = '#2e7d32'

/** How high the top of the HP / stamina / eitr lines (85%) and of the HP/s line (95%) sit in the chart, as a fraction of its height. */
const STATS_PEAK_HEIGHT = 0.85
const REGEN_PEAK_HEIGHT = 0.95

const formatValue = (value: number | null) => (value == null ? '' : formatNumber(value))

/**
 * Summed HP, stamina and eitr of the foods over time on the left axis, and HP/s on its own
 * right axis, since its values (a few points) would be a flat line on the HP scale.
 */
export function FoodChart({foods}: { foods: readonly Food[] }) {
	const curve = useMemo(() => statCurve(foods), [foods])
	const end = curve.at(-1)?.time ?? 0
	// Both axes get a maximum that puts the top of the HP/s line at 95% of the chart's height and the top of the
	// HP, stamina and eitr lines at 85%, so at the start the HP/s line always runs above them instead of crossing them.
	// The 5% above the HP/s line also keeps its (thick) line from being drawn on, and cut off by, the top edge.
	const statsPeak = Math.max(0, ...curve.flatMap((p) => [p.hp, p.stamina, p.eitr]))
	const regenPeak = Math.max(0, ...curve.map((p) => p.hpPerSecond))
	// Without any such values the axes fall back to their own scale.
	const statsMax = statsPeak > 0 ? statsPeak / STATS_PEAK_HEIGHT : undefined
	const regenMax = regenPeak > 0 ? regenPeak / REGEN_PEAK_HEIGHT : 1

	return (
		<LineChart
			height={380}
			xAxis={[
				{
					data: curve.map((p) => p.time),
					scaleType: 'linear',
					label: 'Time after eating (minutes)',
					min: 0,
					max: end,
					valueFormatter: (value: number, context) =>
						context.location === 'tooltip' ? `Minute ${formatNumber(value)}` : formatNumber(value),
				},
			]}
			yAxis={[
				{id: 'stats', label: 'HP / Stamina / Eitr', min: 0, max: statsMax, width: 60},
				{
					id: 'regen',
					label: 'HP / sec',
					min: 0,
					max: regenMax,
					position: 'right',
					width: 60,
					// Green like its line and the legend.
					sx: {
						[`.${axisClasses.line}, .${axisClasses.tick}`]: {stroke: regenColor},
						[`.${axisClasses.tickLabel}, .${axisClasses.label}`]: {fill: regenColor},
					},
				},
			]}
			series={[
				{
					id: 'hp',
					label: 'HP',
					color: '#d32f2f',
					data: curve.map((p) => p.hp)
				},
				{
					id: 'stamina',
					label: 'Stamina',
					color: '#f9a825',
					data: curve.map((p) => p.stamina)
				},
				{
					id: 'eitr',
					label: 'Eitr',
					color: '#7b1fa2',
					data: curve.map((p) => p.eitr),
					// No dots along the x-axis when none of the foods gives eitr.
					showMark: curve.some((p) => p.eitr > 0),
				},
				{
					id: 'hpPerSecond',
					label: 'HP / sec (right axis)',
					color: regenColor,
					data: curve.map((p) => p.hpPerSecond),
					yAxisId: 'regen',
					// Flat while the foods last, dropping straight down at the minute one wears off.
					curve: 'stepAfter' as const,
					showMark: false,
				},
			].map((series) => ({
				yAxisId: 'stats',
				// One dot per minute on the decaying stats.
				curve: 'linear' as const,
				showMark: true,
				...series,
				valueFormatter: formatValue,
			}))}
			sx={{
				// Thicker, so the line on the other axis stands out.
				[`& .${lineClasses.line}[data-series="hpPerSecond"]`]: {strokeWidth: 3},
			}}
		/>
	)
}
