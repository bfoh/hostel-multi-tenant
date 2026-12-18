import { LineChart } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { OccupancyAreaChart, OccupancyChartFrame } from '@/components/dashboard/occupancy-area-chart'
import { getOccupancyTrend } from '@/lib/data/dashboard'

export async function OccupancyChart() {
  // The trend counts bookings, so dorm rooms with several guests can push a
  // day past the room total; occupancy can't be more than full.
  const trend = (await getOccupancyTrend()).map((d) => {
    const occupied = Math.min(d.total, d.occupied)
    return { ...d, occupied, pct: d.total > 0 ? Math.round((occupied / d.total) * 100) : 0 }
  })
  const avg = trend.length ? Math.round(trend.reduce((s, d) => s + d.pct, 0) / trend.length) : 0

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Occupancy</CardTitle>
        <CardDescription>
          Last 7 days{trend.length > 0 && <> · 7-day average <span className="num font-medium text-text-secondary">{avg}%</span></>}
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-3 sm:pt-3">
        {trend.length === 0 ? (
          <EmptyState
            size="sm"
            icon={<LineChart />}
            title="No occupancy yet"
            description="Add rooms and bookings and the last week's occupancy shows here."
          />
        ) : (
          <OccupancyAreaChart data={trend} />
        )}
      </CardContent>
    </Card>
  )
}

export function OccupancyChartSkeleton() {
  return (
    <Card aria-hidden="true">
      <CardHeader>
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-1 h-3 w-36" />
      </CardHeader>
      <CardContent className="pt-3 sm:pt-3">
        <div className="h-52 w-full sm:h-56">
          <OccupancyChartFrame pulse />
        </div>
      </CardContent>
    </Card>
  )
}
