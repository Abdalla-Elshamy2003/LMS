import { Bar, BarChart, CartesianGrid, Cell, LabelList, Tooltip, XAxis, YAxis } from 'recharts'
import ChartFrame from './ChartFrame'
import { axis, emphasis, fmtCount, grid, tooltip, valueLabel } from './chartTheme'

/** Students per academic level. Levels that need follow-up are drawn in the attention ink. */
export default function DistributionChart({ data }) {
  const summary = `عدد الطلاب في كل مستوى أكاديمي: ${data.map((d) => `${d.name} ${fmtCount(d.value)}`).join('، ')}`
  return (
    <ChartFrame summary={summary}>
      <BarChart layout="vertical" data={data} margin={{ top: 4, right: 4, bottom: 18, left: 30 }} barCategoryGap="26%">
        <CartesianGrid horizontal={false} {...grid} />
        <XAxis type="number" reversed allowDecimals={false} tickLine={false} axisLine={{ stroke: axis.stroke }} tick={axis.tick} tickFormatter={fmtCount}
          label={{ value: 'عدد الطلاب', position: 'insideBottom', offset: -12, ...axis.label }} />
        <YAxis type="category" dataKey="name" orientation="right" width={92} tickLine={false} axisLine={false} tick={axis.tick} />
        <Tooltip {...tooltip} formatter={(value) => [`${fmtCount(value)} طالب`, 'العدد']} />
        <Bar dataKey="value" radius={[6, 0, 0, 6]} maxBarSize={26} isAnimationActive={false}>
          {data.map((d) => <Cell key={d.key} fill={d.attention ? emphasis.attention : emphasis.base} />)}
          <LabelList dataKey="value" position="left" formatter={fmtCount} {...valueLabel} />
        </Bar>
      </BarChart>
    </ChartFrame>
  )
}
