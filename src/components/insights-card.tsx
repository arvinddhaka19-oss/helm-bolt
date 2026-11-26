import { useEffect, useState } from "react"
import { Sparkles, TrendingUp, TrendingDown } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { generateInsights, generateWeekComparisons } from "@/lib/insights"
import { supabase } from "@/lib/supabase"
import type { MetricReading } from "@/types"

export function InsightsCard() {
  const [insightTexts, setInsightTexts] = useState<string[]>([])
  const [comparisons, setComparisons] = useState<ReturnType<typeof generateWeekComparisons>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void (async () => {
      const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString()
      const { data, error } = await supabase
        .from("metrics")
        .select("id, module, label, value, status, percent, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: true })

      if (error || !data) {
        setInsightTexts([])
        setComparisons([])
        setLoading(false)
        return
      }

      const history = data as MetricReading[]
      setInsightTexts(generateInsights(history).map((i) => i.text))
      setComparisons(generateWeekComparisons(history))
      setLoading(false)
    })()
  }, [])

  return (
    <Card className="border-[#0A1C14] bg-[#0A1C14] shadow-lg shadow-black/20">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
          <Sparkles className="size-4 text-[#FFD700]" />
          Smart insights
          <span className="text-xs font-normal text-[#F8FAFC]/40">last 14 days</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {loading && <p className="text-xs text-[#F8FAFC]/40">Analyzing your history...</p>}

        {!loading && insightTexts.length === 0 && comparisons.length === 0 && (
          <p className="text-xs text-[#F8FAFC]/40">
            Log a few metric updates over several days to unlock trends and streaks.
          </p>
        )}

        {insightTexts.map((text) => (
          <div
            key={text}
            className="flex items-start gap-2 rounded-lg border border-[#F8FAFC]/5 bg-[#040D0A]/50 p-3"
          >
            <Sparkles className="mt-0.5 size-3.5 shrink-0 text-[#FFD700]" />
            <p className="text-xs text-[#F8FAFC]/75">{text}</p>
          </div>
        ))}

        {comparisons.map((c) => {
          const improved =
            (c.unit === "%" || c.unit === "h") ? (c.change ?? 0) > 0 : (c.change ?? 0) !== 0
          const TrendIcon = (c.change ?? 0) > 0 ? TrendingUp : TrendingDown
          return (
            <div
              key={`cmp-${c.label}`}
              className="flex items-center justify-between gap-3 rounded-lg border border-[#F8FAFC]/5 bg-[#040D0A]/50 p-3"
            >
              <div className="flex items-center gap-2">
                <TrendIcon className={improved ? "size-3.5 text-[#00FF66]" : "size-3.5 text-[#C8102E]"} />
                <span className="text-xs text-[#F8FAFC]/75">{c.label}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-[#F8FAFC]/40">
                  {c.lastWeek}{c.unit} → {c.thisWeek}{c.unit}
                </span>
                <Badge
                  variant="outline"
                  className={
                    improved
                      ? "border-[#00FF66]/30 text-[#00FF66]"
                      : "border-[#FFD700]/30 text-[#FFD700]"
                  }
                >
                  {(c.change ?? 0) > 0 ? "+" : ""}{c.change}{c.unit}
                </Badge>
              </div>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
