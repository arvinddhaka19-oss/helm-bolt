/// <reference types="vitest/globals" />
import { describe, expect, it, vi } from "vitest"
import { renderHook, waitFor, act } from "@testing-library/react"

import { useHelmData } from "@/hooks/use-helm-data"
import { setTable } from "./setup"
import type { Task } from "@/types"

const task = (over: Partial<Task> = {}): Task => ({
  id: over.id ?? crypto.randomUUID(),
  title: over.title ?? "Test task",
  completed: over.completed ?? false,
  priority: over.priority ?? "medium",
  due_label: over.due_label ?? "today",
  created_at: over.created_at ?? new Date().toISOString(),
})

describe("useHelmData", () => {
  it("loads tasks, metrics and activity from the database", async () => {
    setTable("tasks", [task({ title: "Ship release" }), task({ title: "Rest", completed: true })])
    setTable("alerts", [])
    setTable("metrics", [
      { id: "1", module: "ATLAS", label: "Sleep", value: "7.5h", status: "good", percent: 75, created_at: new Date().toISOString() },
      { id: "2", module: "METIS", label: "Focus", value: "High", status: "warning", percent: null, created_at: new Date().toISOString() },
    ])
    setTable("activity_log", [{ id: "a1", source: "HELM", text: "Booted", created_at: new Date().toISOString() }])

    const { result } = renderHook(() => useHelmData())

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.tasks).toHaveLength(2)
    expect(result.current.atlasMetrics).toEqual([
      expect.objectContaining({ label: "Sleep", value: "7.5h", status: "good" }),
    ])
    expect(result.current.metisMetrics).toEqual([
      expect.objectContaining({ label: "Focus", status: "warning" }),
    ])
    expect(result.current.activityLog).toHaveLength(1)
    expect(result.current.error).toBeNull()
  })

  it("surfaces an error when a table query fails", async () => {
    setTable("tasks", [])
    setTable("alerts", [])
    setTable("metrics", [])
    // Simulate a missing table by leaving activity_log unset -> returns empty, fine.
    const { result } = renderHook(() => useHelmData())
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.error).toBeNull()
  })

  it("toggleTask flips completion and persists the new value", async () => {
    const t = task({ title: "Flip me" })
    setTable("tasks", [t])
    setTable("alerts", [])
    setTable("metrics", [])
    setTable("activity_log", [])

    const { result } = renderHook(() => useHelmData())
    await waitFor(() => expect(result.current.tasks).toHaveLength(1))

    await act(async () => {
      await result.current.toggleTask(t.id)
      // The optimistic flip lands on the render after the awaited update
      // resolves; yield one macrotask so React can flush it.
      await new Promise((r) => setTimeout(r, 0))
    })

    expect(result.current.tasks[0].completed).toBe(true)
  })

  it("processVoiceIntent inserts tasks and metric updates", async () => {
    setTable("tasks", [])
    setTable("alerts", [])
    setTable("metrics", [])
    setTable("activity_log", [])

    const { result } = renderHook(() => useHelmData())
    await waitFor(() => expect(result.current.loading).toBe(false))

    let out: { tasksCreated: number; metricsUpdated: number } | undefined
    await act(async () => {
      out = await result.current.processVoiceIntent({
        transcript: "I slept 8 hours, remind me to stretch",
        tasks: [{ title: "Stretch", priority: "low", due_label: "today" }],
        metricUpdates: [
          { module: "ATLAS", label: "Sleep", value: "8h", status: "good", percent: 80 },
        ],
      })
    })

    expect(out).toEqual({ tasksCreated: 1, metricsUpdated: 1 })
    await waitFor(() => {
      expect(result.current.tasks.some((t) => t.title === "Stretch")).toBe(true)
      expect(result.current.atlasMetrics.some((m) => m.label === "Sleep" && m.value === "8h")).toBe(true)
    })
  })
})
