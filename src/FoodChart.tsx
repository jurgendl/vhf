import { LineChart, lineClasses } from '@mui/x-charts/LineChart'
import { useMemo } from 'react'
import { formatNumber, statCurve } from './foodStats.ts'
import type { Food } from './types/valheim-food.ts'

const formatValue = (value: number | null) => (value == null ? '' : formatNumber(value))

/**
 * Summed HP, stamina and eitr of the foods over time on the left axis, and HP/s on its own
 * right axis, since its values (a few points) would be a flat line on the HP scale.
 */
export function FoodChart({ foods }: { foods: readonly Food[] }) {
  const curve = useMemo(() => statCurve(foods), [foods])
  const end = curve.at(-1)?.time ?? 0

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
        { id: 'stats', label: 'HP / Stamina / Eitr', min: 0, width: 60 },
        { id: 'regen', label: 'HP / sec', min: 0, position: 'right', width: 60 },
      ]}
      series={[
        { id: 'hp', label: 'HP', color: '#d32f2f', data: curve.map((p) => p.hp) },
        { id: 'stamina', label: 'Stamina', color: '#f9a825', data: curve.map((p) => p.stamina) },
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
          color: '#2e7d32',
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
        // Dashed, so the line on the other axis stands out.
        [`& .${lineClasses.line}[data-series="hpPerSecond"]`]: { strokeDasharray: '6 4' },
      }}
    />
  )
}
