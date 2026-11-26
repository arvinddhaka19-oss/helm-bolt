import { useCallback, useState } from "react"
import { findConnectionWithKey } from "@/lib/ai-parser"
import type { AtlasMetric, MetisMetric, Task, HelmAlert, ActivityEntry } from "@/types"

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

interface ChatMessage {
  role: "user" | "assistant"
  content: string
}

function buildHelmContext(atlas: AtlasMetric[], metis: MetisMetric[], tasks: Task[], alerts: HelmAlert[], activity: ActivityEntry[]): string {
  const lines: string[] = []

  if (atlas.length) {
    lines.push("ATLAS (body) metrics: " + atlas.map((m) => `${m.label}=${m.value} (${m.status})`).join(", "))
  }
  if (metis.length) {
    lines.push("METIS (mind) metrics: " + metis.map((m) => `${m.label}=${m.value} (${m.status})`).join(", "))
  }
  if (tasks.length) {
    const open = tasks.filter((t) => !t.completed)
    lines.push(`Tasks: ${open.length} open of ${tasks.length}. Open: ${open.slice(0, 10).map((t) => `"${t.title}" (${t.priority}, due ${t.due_label})`).join("; ")}`)
  }
  if (alerts.length) {
    lines.push("Recent alerts: " + alerts.slice(0, 5).map((a) => `"${a.title}" (${a.severity})`).join("; "))
  }
  if (activity.length) {
    lines.push("Recent activity: " + activity.slice(-8).map((a) => a.text).join(" | "))
  }

  return lines.join("\n")
}

export function useHelmChat(
  atlasMetrics: AtlasMetric[],
  metisMetrics: MetisMetric[],
  tasks: Task[],
  alerts: HelmAlert[],
  activityLog: ActivityEntry[]
) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = useCallback(
    async (content: string) => {
      if (!content.trim() || sending) return
      setError(null)

      const connection = await findConnectionWithKey()

      if (!connection) {
        setError("No AI provider connected yet. Open the Integrations tab and connect one with an API key first.")
        return
      }

      const userMessage: ChatMessage = { role: "user", content: content.trim() }
      const nextMessages = [...messages, userMessage]
      setMessages(nextMessages)
      setSending(true)

      try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/ai-chat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            messages: nextMessages.slice(-12),
            provider: connection.provider,
            apiKey: connection.apiKey,
            helmContext: buildHelmContext(atlasMetrics, metisMetrics, tasks, alerts, activityLog),
          }),
        })

        const data = await res.json().catch(() => null)

        if (!res.ok || !data || data.error || !data.reply) {
          setError(data?.error || "The AI provider could not be reached. Check the API key on the Integrations tab.")
          setMessages(nextMessages.slice(0, -1))
        } else {
          setMessages([...nextMessages, { role: "assistant", content: data.reply }])
        }
      } catch {
        setError("Network error reaching the AI provider.")
        setMessages(nextMessages.slice(0, -1))
      } finally {
        setSending(false)
      }
    },
    [messages, sending, atlasMetrics, metisMetrics, tasks, alerts, activityLog]
  )

  const clear = useCallback(() => {
    setMessages([])
    setError(null)
  }, [])

  return { messages, sending, error, send, clear }
}
