import { describe, expect, it } from "vitest"

import { generateInsights, generateWeekComparisons } from "@/lib/insights"
import type { MetricReading } from "@/types"

let seq = 0
function reading(over: Partial<MetricReading> = {}): MetricReading {
  seq++
  return {
    id: String(seq),
    module: over.module ?? "ATLAS",
    label: over.label ?? "Sleep",
    value: over.value ?? "7h",
    status: over.status ?? "good",
    percent: over.percent ?? null,
    created_at: over.created_at ?? new Date(Date.now() - seq * 60 * 60 * 1000).toISOString(),
  }
}

describe("generateInsights", () => {
  it("flags a good streak of 3+ readings", () => {
    const history = [0, 1, 2].map((i) =>
      reading({ label: "Sleep", value: "8h", status: "good", created_at: new Date(Date.now() - i * 86400000).toISOString() })
    )
    const insights = generateInsights(history)
    expect(insights.some((i) => i.text.includes("Sleep has been in the good range"))).toBe(true)
  })

  it("flags a critical streak", () => {
    const history = [0, 1, 2].map((i) =>
      reading({ label: "Strain", value: "18", status: "critical", created_at: new Date(Date.now() - i * 86400000).toISOString() })
    )
    const insights = generateInsights(history)
    expect(insights.some((i) => i.text.includes("critical") && i.text.includes("Strain"))).toBe(true)
  })

  it("detects an upward trend for higher-is-better metrics", () => {
    const base = Date.now()
    const history = [
      reading({ label: "Readiness", value: "60", status: "warning", created_at: new Date(base - 3 * 86400000).toISOString() }),
      reading({ label: "Readiness", value: "65", status: "warning", created_at: new Date(base - 2 * 86400000).toISOString() }),
      reading({ label: "Readiness", value: "72", status: "good", created_at: new Date(base - 86400000).toISOString() }),
    ]
    const insights = generateInsights(history)
    expect(insights.some((i) => i.text.includes("trending up (60") && i.text.includes("72"))).toBe(true)
  })

  it("returns nothing with too little data", () => {
    expect(generateInsights([reading()])).toEqual([])
    expect(generateInsights([])).toEqual([])
  })

  it("ignores metrics with non-numeric values", () => {
    const history = [0, 1, 2].map((i) =>
      reading({ label: "Mood", value: "great", status: "good", created_at: new Date(Date.now() - i * 86400000).toISOString() })
    )
    expect(generateInsights(history)).toEqual([])
  })
})

describe("generateWeekComparisons", () => {
  it("compares this week's average to last week's", () => {
    const now = Date.now()
    const history = [
      reading({ label: "Sleep", value: "7h", created_at: new Date(now - 2 * 86400000).toISOString() }),
      reading({ label: "Sleep", value: "7.6h", created_at: new Date(now - 3 * 86400000).toISOString() }),
      reading({ label: "Sleep", value: "6h", created_at: new Date(now - 10 * 86400000).toISOString() }),
      reading({ label: "Sleep", value: "6.4h", created_at: new Date(now - 11 * 86400000).toISOString() }),
    ]
    const comps = generateWeekComparisons(history)
    expect(comps).toHaveLength(1)
    const c = comps[0]
    expect(c.thisWeek).toBeCloseTo(7.3, 1)
    expect(c.lastWeek).toBeCloseTo(6.2, 1)
    expect(c.change).toBeCloseTo(1.1, 1)
    expect(c.unit).toBe("h")
  })

  it("drops metrics with no data in both weeks", () => {
    const now = Date.now()
    const history = [
      reading({ label: "Hydration", value: "60%", created_at: new Date(now - 30 * 86400000).toISOString() }),
    ]
    expect(generateWeekComparisons(history)).toEqual([])
  })
})
