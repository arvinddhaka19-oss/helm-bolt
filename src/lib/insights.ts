import type { MetricReading } from "@/types"

export interface MetricInsight {
  label: string
  module: "ATLAS" | "METIS"
  kind: "streak" | "best" | "trend" | "info"
  text: string
}

interface InsightRule {
  label: string
  direction: "up" | "down"
  better: "higher" | "lower"
}

const RULES: InsightRule[] = [
  { label: "Sleep", direction: "up", better: "higher" },
  { label: "Readiness", direction: "up", better: "higher" },
  { label: "Hydration", direction: "up", better: "higher" },
  { label: "Mood", direction: "up", better: "higher" },
  { label: "Focus", direction: "up", better: "higher" },
  { label: "Strain", direction: "down", better: "lower" },
  { label: "Cognitive Load", direction: "down", better: "lower" },
  { label: "Sensory Load", direction: "down", better: "lower" },
]

function numericValue(value: string): number | null {
  const num = parseFloat(value.replace(/[^0-9.]/g, ""))
  return Number.isNaN(num) ? null : num
}

export function generateInsights(history: MetricReading[]): MetricInsight[] {
  const insights: MetricInsight[] = []

  const byLabel = new Map<string, MetricReading[]>()
  for (const reading of history) {
    const list = byLabel.get(reading.label) ?? []
    list.push(reading)
    byLabel.set(reading.label, list)
  }

  for (const rule of RULES) {
    const readings = (byLabel.get(rule.label) ?? [])
      .slice()
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())

    if (readings.length < 3) continue

    const values = readings
      .map((r) => numericValue(r.value))
      .filter((v): v is number => v != null)

    if (values.length < 3) continue

    const recent = values.slice(-3)
    const goodStreak = readings.slice(-3).every((r) => r.status === "good")
    const badStreak = readings.slice(-3).every((r) => r.status === "critical")

    if (goodStreak) {
      insights.push({
        label: rule.label,
        module: readings[0].module,
        kind: "streak",
        text: `${rule.label} has been in the good range for ${recent.length} consecutive readings`,
      })
      continue
    }

    if (badStreak) {
      insights.push({
        label: rule.label,
        module: readings[0].module,
        kind: "trend",
        text: `${rule.label} has been critical for ${recent.length} consecutive readings — worth attention`,
      })
      continue
    }

    const last = values[values.length - 1]
    const first = values[0]

    if (rule.better === "higher" && last > first) {
      insights.push({
        label: rule.label,
        module: readings[0].module,
        kind: "trend",
        text: `${rule.label} trending up (${first} → ${last})`,
      })
    } else if (rule.better === "lower" && last < first) {
      insights.push({
        label: rule.label,
        module: readings[0].module,
        kind: "trend",
        text: `${rule.label} trending down (${first} → ${last})`,
      })
    } else if (rule.better === "higher" && rule.label === "Sleep" && last >= 8) {
      const best = Math.max(...values)
      if (last === best) {
        insights.push({
          label: rule.label,
          module: readings[0].module,
          kind: "best",
          text: `${rule.label} at a personal best for this period (${last}h)`,
        })
      }
    }
  }

  return insights.slice(0, 6)
}

export interface WeekComparison {
  label: string
  module: "ATLAS" | "METIS"
  thisWeek: number | null
  lastWeek: number | null
  change: number | null
  unit: string
}

function weekAverage(readings: MetricReading[]): number | null {
  const values = readings
    .map((r) => numericValue(r.value))
    .filter((v): v is number => v != null)
  if (values.length === 0) return null
  return values.reduce((sum, v) => sum + v, 0) / values.length
}

export function generateWeekComparisons(history: MetricReading[]): WeekComparison[] {
  const now = Date.now()
  const weekMs = 7 * 24 * 60 * 60 * 1000
  const byLabel = new Map<string, MetricReading[]>()

  for (const reading of history) {
    const list = byLabel.get(reading.label) ?? []
    list.push(reading)
    byLabel.set(reading.label, list)
  }

  const comparisons: WeekComparison[] = []

  for (const [label, readings] of byLabel) {
    const sorted = readings.slice().sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    )
    const thisWeek = sorted.filter(
      (r) => now - new Date(r.created_at).getTime() <= weekMs
    )
    const lastWeek = sorted.filter((r) => {
      const age = now - new Date(r.created_at).getTime()
      return age > weekMs && age <= 2 * weekMs
    })

    const thisAvg = weekAverage(thisWeek)
    const lastAvg = weekAverage(lastWeek)
    if (thisAvg == null || lastAvg == null) continue

    const unitMatch = sorted[sorted.length - 1].value.match(/[^0-9.]+$/)
    comparisons.push({
      label,
      module: sorted[0].module,
      thisWeek: Math.round(thisAvg * 10) / 10,
      lastWeek: Math.round(lastAvg * 10) / 10,
      change: Math.round((thisAvg - lastAvg) * 10) / 10,
      unit: unitMatch ? unitMatch[0] : "",
    })
  }

  return comparisons
    .sort((a, b) => Math.abs(b.change ?? 0) - Math.abs(a.change ?? 0))
    .slice(0, 5)
}
