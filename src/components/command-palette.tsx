import { useEffect } from "react"
import {
  Activity,
  LayoutDashboard,
  MessageSquare,
  PanelsTopLeft,
  PlugZap,
  Mic,
  CheckSquare,
} from "lucide-react"

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import type { Task } from "@/types"

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onToggleTask: (id: string) => void
  tasks: Task[]
}

export function CommandPalette({ open, onOpenChange, onToggleTask, tasks }: CommandPaletteProps) {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        onOpenChange(!open)
      }
    }
    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [open, onOpenChange])

  const views = [
    { key: "modules", label: "Modules", icon: PanelsTopLeft },
    { key: "chat", label: "AI Chat", icon: MessageSquare },
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    { key: "activity", label: "Activity", icon: Activity },
    { key: "integrations", label: "Integrations", icon: PlugZap },
  ] as const

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Search views, tasks, and actions..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        <CommandGroup heading="Go to">
          {views.map((v) => (
            <CommandItem
              key={v.key}
              onSelect={() => {
                window.dispatchEvent(new CustomEvent("helm-navigate", { detail: v.key }))
                onOpenChange(false)
              }}
            >
              <v.icon className="mr-2 size-4" />
              {v.label}
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Tasks">
          {tasks.filter((t) => !t.completed).slice(0, 8).map((task) => (
            <CommandItem
              key={task.id}
              onSelect={() => {
                onToggleTask(task.id)
                onOpenChange(false)
              }}
            >
              <CheckSquare className="mr-2 size-4 text-[#FFD700]" />
              {task.title}
              <span className="ml-auto text-xs text-[#F8FAFC]/30">{task.due_label}</span>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Actions">
          <CommandItem
            onSelect={() => {
              window.dispatchEvent(new CustomEvent("helm-navigate", { detail: "modules" }))
              onOpenChange(false)
            }}
          >
            <Mic className="mr-2 size-4" />
            Log an update by voice
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}
