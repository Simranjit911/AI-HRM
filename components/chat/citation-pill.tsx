"use client"

import Link from "next/link"
import { FileText } from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

export interface CitationItem {
  documentId: string
  title: string
  page: number | null
}

export function CitationPill({ source }: { source: CitationItem }) {
  const label =
    source.page !== null ? `${source.title}, p.${source.page}` : source.title

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          href={`/documents?id=${encodeURIComponent(source.documentId)}`}
          className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-primary/5 px-2.5 py-0.5 text-[11px] font-medium text-primary transition-colors hover:border-primary/40 hover:bg-primary/10"
        >
          <FileText className="size-3 shrink-0" />
          <span className="max-w-[180px] truncate">{label}</span>
        </Link>
      </TooltipTrigger>
      <TooltipContent side="top">
        <p className="font-semibold">{source.title}</p>
        {source.page !== null && (
          <p className="text-xs text-muted-foreground">Page {source.page}</p>
        )}
        <p className="text-[10px] text-muted-foreground">View in documents</p>
      </TooltipContent>
    </Tooltip>
  )
}
