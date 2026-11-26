import { describe, it } from "vitest"
import { renderHook, waitFor, act } from "@testing-library/react"

import { useHelmData } from "@/hooks/use-helm-data"
import { setTable } from "./setup"

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

describe("probe toggle", () => {
  it("samples state over time after toggle", async () => {
    const t = { id: "x1", title: "P", completed: false, priority: "medium" as const, due_label: "today", created_at: new Date().toISOString() }
    setTable("tasks", [t])
    setTable("alerts", [])
    setTable("metrics", [])
    setTable("activity_log", [])

    const { result } = renderHook(() => useHelmData())
    await waitFor(() => expect(result.current.tasks).toHaveLength(1))

    await act(async () => {
      await result.current.toggleTask("x1")
    })

    for (const ms of [0, 10, 50, 100, 300]) {
      await sleep(ms)
      console.log(`t+${ms}ms:`, JSON.stringify(result.current.tasks.map((x) => x.completed)), "err=", result.current.error)
    }
  })
})
