/// <reference types="vitest/globals" />
import { describe, expect, it } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { App } from "@/App"
import { setTable } from "./setup"

function seedEmptyDb() {
  setTable("tasks", [])
  setTable("alerts", [])
  setTable("metrics", [])
  setTable("activity_log", [])
}

describe("App shell", () => {
  it("renders the header and default Modules view", async () => {
    seedEmptyDb()
    render(<App />)

    expect(screen.getByText("H.E.L.M.")).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByRole("navigation", { name: /primary views/i })).toBeInTheDocument()
    })
    expect(screen.getByText("Modules")).toBeInTheDocument()
  })

  it("navigates to AI Chat and back via nav buttons", async () => {
    seedEmptyDb()
    const user = userEvent.setup()
    render(<App />)

    await waitFor(() => expect(screen.getAllByText("AI Chat").length).toBeGreaterThan(0))

    await user.click(screen.getAllByText("AI Chat")[0])
    expect(screen.getByText(/knows your metrics, tasks/i)).toBeInTheDocument()

    await user.click(screen.getAllByText("Overview")[0])
    expect(screen.getByText(/Smart insights/i)).toBeInTheDocument()
  })

  it("opens the command palette with Cmd+K and lists views", async () => {
    seedEmptyDb()
    const user = userEvent.setup()
    render(<App />)

    await waitFor(() => expect(screen.getAllByText("Modules").length).toBeGreaterThan(0))

    await user.keyboard("{Meta>}k")

    const dialog = await screen.findByRole("dialog")
    expect(dialog).toBeInTheDocument()
    expect(screen.getByText("Go to")).toBeInTheDocument()
    expect(screen.getAllByText("Integrations").length).toBeGreaterThan(0)
  })

  it("shows the AI Chat empty state with suggestion prompts", async () => {
    seedEmptyDb()
    const user = userEvent.setup()
    render(<App />)

    await waitFor(() => expect(screen.getAllByText("AI Chat").length).toBeGreaterThan(0))
    await user.click(screen.getAllByText("AI Chat")[0])

    expect(screen.getByText(/Ask your AI copilot/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "How am I doing this week?" })).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/Ask about your metrics/i)).toBeInTheDocument()
  })

  it("Activity view renders the log feed", async () => {
    setTable("tasks", [])
    setTable("alerts", [])
    setTable("metrics", [])
    setTable("activity_log", [
      { id: "log-1", source: "HELM", text: "System check complete", created_at: new Date().toISOString() },
    ])
    const user = userEvent.setup()
    render(<App />)

    await waitFor(() => expect(screen.getAllByText("Activity").length).toBeGreaterThan(0))
    await user.click(screen.getAllByText("Activity")[0])

    await waitFor(() => expect(screen.getByText(/System check complete/i)).toBeInTheDocument())
  })
})
