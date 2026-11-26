import "@testing-library/jest-dom/vitest"

import { beforeEach, vi } from "vitest"
import { cleanup } from "@testing-library/react"

beforeEach(() => {
  cleanup()
  vi.clearAllMocks()
})

type QueryResult<T> = { data: T[] | null; error: { message: string } | null }

interface FakeTable {
  selectCalls: number
  rows: Record<string, unknown>[]
}

export const fakeTables: Record<string, FakeTable> = {}

export function setTable(name: string, rows: Record<string, unknown>[]) {
  fakeTables[name] = { selectCalls: 0, rows }
}

function makeQuery(name: string) {
  const state = {
    filters: [] as Array<{ op: string; col: string; val: unknown }>,
    order: null as string | null,
    limitN: null as number | null,
    head: false,
  }

  const builder: Record<string, unknown> = {
    select: (_cols?: unknown, opts?: { head?: boolean }) => {
      state.head = opts?.head ?? false
      if (state.head) {
        fakeTables[name] ??= { selectCalls: 0, rows: [] }
        fakeTables[name].selectCalls++
      }
      return builder
    },
    insert: (rows: Record<string, unknown> | Record<string, unknown>[]) => {
      builder._inserted = Array.isArray(rows) ? rows : [rows]
      return builder
    },
    update: (patch: Record<string, unknown>) => {
      builder._updatePatch = patch
      return builder
    },
    delete: () => builder,
    eq: (col: string, val: unknown) => {
      state.filters.push({ op: "eq", col, val })
      return builder
    },
    neq: (col: string, val: unknown) => {
      state.filters.push({ op: "neq", col, val })
      return builder
    },
    gte: (col: string, val: unknown) => {
      state.filters.push({ op: "gte", col, val })
      return builder
    },
    lte: (col: string, val: unknown) => {
      state.filters.push({ op: "lte", col, val })
      return builder
    },
    gt: (col: string, val: unknown) => {
      state.filters.push({ op: "gt", col, val })
      return builder
    },
    lt: (col: string, val: unknown) => {
      state.filters.push({ op: "lt", col, val })
      return builder
    },
    ilike: (col: string, val: unknown) => {
      state.filters.push({ op: "ilike", col, val })
      return builder
    },
    order: (col: string) => {
      state.order = col
      return builder
    },
    limit: (n: number) => {
      state.limitN = n
      return builder
    },
    single: () => builder,
    then: undefined as unknown,
  }

  builder.then = (resolve: (r: QueryResult<Record<string, unknown>>) => void) => {
    const table = fakeTables[name]
    if (!table) {
      setTimeout(() => resolve({ data: [], error: null }), 0)
      return Promise.resolve({ data: [], error: null })
    }
    let rows = [...table.rows]
    for (const f of state.filters) {
      rows = rows.filter((r) => {
        const rv = r[f.col]
        switch (f.op) {
          case "eq": return rv === f.val
          case "neq": return rv !== f.val
          case "gte": return String(rv) >= String(f.val)
          case "lte": return String(rv) <= String(f.val)
          case "gt": return String(rv) > String(f.val)
          case "lt": return String(rv) < String(f.val)
          case "ilike": {
            if (typeof f.val !== "string") return true
            const pattern = f.val.replace(/%/g, "").toLowerCase()
            return String(rv).toLowerCase().includes(pattern)
          }
          default: return true
        }
      })
    }
    if (state.order) {
      rows.sort((a, b) => String(a[state.order!]).localeCompare(String(b[state.order!])))
    }
    if (state.limitN != null) rows = rows.slice(0, state.limitN)

    if (builder._updatePatch) {
      const patch = builder._updatePatch
      for (const row of rows) Object.assign(row, patch)
    }
    if (builder._inserted) {
      for (const r of builder._inserted) table.rows.push({ id: crypto.randomUUID(), ...r })
    }

    const result: QueryResult<Record<string, unknown>> = state.head
      ? { data: null, error: null }
      : { data: rows, error: null }
    setTimeout(() => resolve(result), 0)
    return Promise.resolve(result)
  }

  return builder
}

export const mockChannel = {
  on: vi.fn().mockReturnThis(),
  subscribe: vi.fn().mockReturnThis(),
}

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (name: string) => makeQuery(name),
    channel: () => mockChannel,
    removeChannel: vi.fn().mockResolvedValue(undefined),
  },
}))

// jsdom lacks matchMedia used by some UI components
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
})

// jsdom lacks ScrollArea-related IntersectionObserver and scrollTo
Element.prototype.scrollTo = vi.fn()
window.HTMLElement.prototype.scrollIntoView = vi.fn()
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as typeof ResizeObserver
