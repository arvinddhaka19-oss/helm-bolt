import { useEffect, useRef, useState } from "react"
import { MessageSquare, Send, Trash2, Bot, User } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useHelmChat } from "@/hooks/use-helm-chat"
import type { AtlasMetric, MetisMetric, Task, HelmAlert, ActivityEntry } from "@/types"
import { cn } from "@/lib/utils"

interface ChatPanelProps {
  atlasMetrics: AtlasMetric[]
  metisMetrics: MetisMetric[]
  tasks: Task[]
  alerts: HelmAlert[]
  activityLog: ActivityEntry[]
}

const SUGGESTIONS = [
  "How am I doing this week?",
  "What should I focus on next?",
  "Summarize my current state",
]

export function ChatPanel({ atlasMetrics, metisMetrics, tasks, alerts, activityLog }: ChatPanelProps) {
  const { messages, sending, error, send, clear } = useHelmChat(atlasMetrics, metisMetrics, tasks, alerts, activityLog)
  const [input, setInput] = useState("")
  const scrollEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, sending])

  const handleSubmit = () => {
    if (!input.trim() || sending) return
    void send(input)
    setInput("")
  }

  return (
    <Card className="flex h-full min-h-0 flex-col border-[#0A1C14] bg-[#0A1C14] shadow-lg shadow-black/40">
      <CardHeader className="flex-row items-center justify-between pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
          <MessageSquare className="size-4 text-[#FFD700]" />
          HELM CHAT
          <span className="text-xs font-normal text-[#F8FAFC]/40">
            Ask your AI copilot
          </span>
        </CardTitle>
        {messages.length > 0 && (
          <Button
            size="icon"
            variant="ghost"
            className="size-7 text-[#F8FAFC]/40 hover:bg-[#040D0A] hover:text-[#F8FAFC]"
            onClick={clear}
            aria-label="Clear conversation"
          >
            <Trash2 className="size-3.5" />
          </Button>
        )}
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
        <ScrollArea className="min-h-0 flex-1 pr-2">
          <div className="flex flex-col gap-3">
            {messages.length === 0 && !error && (
              <div className="flex flex-col gap-3 py-6">
                <p className="text-center text-xs text-[#F8FAFC]/40">
                  Your AI copilot knows your metrics, tasks, and recent activity.
                </p>
                <div className="flex flex-col gap-1.5">
                  {SUGGESTIONS.map((s) => (
                    <Button
                      key={s}
                      variant="outline"
                      size="sm"
                      className="justify-start border-[#0A1C14] bg-[#040D0A]/50 text-xs text-[#F8FAFC]/60 hover:bg-[#040D0A] hover:text-[#FFD700]"
                      onClick={() => void send(s)}
                    >
                      {s}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-md border border-[#C8102E]/40 bg-[#C8102E]/10 px-3 py-2">
                <p className="text-xs text-[#F8FAFC]/70">{error}</p>
              </div>
            )}

            {messages.map((msg, i) => (
              <div
                key={i}
                className={cn("flex gap-2", msg.role === "user" ? "justify-end" : "justify-start")}
              >
                {msg.role === "assistant" && (
                  <span className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#FFD700]/15">
                    <Bot className="size-3 text-[#FFD700]" />
                  </span>
                )}
                <div
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-xs leading-relaxed",
                    msg.role === "user"
                      ? "bg-[#FFD700]/15 text-[#F8FAFC]"
                      : "bg-[#040D0A] text-[#F8FAFC]/80"
                  )}
                >
                  {msg.content}
                </div>
                {msg.role === "user" && (
                  <span className="mt-1 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#00FF66]/15">
                    <User className="size-3 text-[#00FF66]" />
                  </span>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#F8FAFC]/40">
                <Bot className="size-3 text-[#FFD700]" />
                <span className="animate-pulse">Thinking...</span>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>
        </ScrollArea>

        <div className="flex items-center gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                handleSubmit()
              }
            }}
            placeholder="Ask about your metrics, tasks, or day..."
            className="border-[#0A1C14] bg-[#040D0A] text-sm text-[#F8FAFC] placeholder:text-[#F8FAFC]/30"
            disabled={sending}
          />
          <Button
            size="icon"
            className="shrink-0 bg-[#FFD700] text-[#040D0A] hover:bg-[#FFD700]/80"
            onClick={handleSubmit}
            disabled={!input.trim() || sending}
          >
            <Send className="size-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
