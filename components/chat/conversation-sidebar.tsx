"use client"

import { useState } from "react"
import { Plus, MessageSquare, Trash2, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "cn"

export interface ConversationSummary {
  id: string
  title: string | null
  createdAt: string | Date
  updatedAt: string | Date
  _count?: {
    messages: number
  }
}

export interface ConversationSidebarProps {
  conversations: ConversationSummary[]
  activeId?: string
  onSelect: (id: string) => void
  onNew: () => void
  onDelete: (id: string) => Promise<void>
  onCopyChat?: () => void
  isCopyDisabled?: boolean
  isLoading?: boolean
  onToggleCollapse?: () => void
}

export function ConversationSidebarContent({
  conversations,
  activeId,
  onSelect,
  onNew,
  onDelete,
  isLoading,
}: ConversationSidebarProps) {
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const confirmDelete = async () => {
    if (!deleteId) return
    setIsDeleting(true)
    try {
      await onDelete(deleteId)
      setDeleteId(null)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="flex h-full w-full flex-col bg-card/40">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border/60 p-3.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Conversations
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={onNew}
            className="h-7 gap-1 px-2.5 text-xs font-medium shadow-2xs"
          >
            <Plus className="size-3.5" />
            New chat
          </Button>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 space-y-1 overflow-y-auto p-2">
        {isLoading && conversations.length === 0 ? (
          <div className="flex items-center justify-center gap-2 p-6 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            <span>Loading history…</span>
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 p-6 text-center text-xs text-muted-foreground">
            <MessageSquare className="size-6 stroke-[1.5] text-muted-foreground/60" />
            <p className="font-medium text-foreground">No conversations yet</p>
            <p className="text-[11px]">Start a conversation by typing below.</p>
          </div>
        ) : (
          conversations.map((conv) => {
            const isActive = conv.id === activeId
            return (
              <div
                key={conv.id}
                className={cn(
                  "group relative flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                  isActive
                    ? "border border-primary/20 bg-primary/10 font-semibold text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
                onClick={() => onSelect(conv.id)}
              >
                <div className="flex items-center gap-2 overflow-hidden pr-6">
                  <MessageSquare className="size-3.5 shrink-0 opacity-70" />
                  <span className="truncate">
                    {conv.title || "New conversation"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setDeleteId(conv.id)
                  }}
                  className="absolute right-2 rounded-sm p-1 opacity-0 transition-opacity group-hover:opacity-100 hover:text-destructive"
                  title="Delete conversation"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            )
          })
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
      >
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="text-sm">Delete conversation?</DialogTitle>
            <DialogDescription className="text-xs">
              This permanently removes the conversation and all its messages.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              disabled={isDeleting}
              onClick={() => setDeleteId(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={confirmDelete}
            >
              {isDeleting ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function ConversationSidebar({
  collapsed,
  ...props
}: ConversationSidebarProps & { collapsed?: boolean }) {
  return (
    <div
      className={cn(
        "hidden h-full shrink-0 flex-col overflow-hidden border-r border-border/60 transition-all duration-300 ease-in-out md:flex",
        collapsed
          ? "pointer-events-none w-0 border-r-0 opacity-0"
          : "w-72 opacity-100"
      )}
    >
      <div className="flex h-full w-72 flex-col">
        <ConversationSidebarContent {...props} />
      </div>
    </div>
  )
}
