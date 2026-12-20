"use client"

import { useState } from "react"
import {
  DocumentIndexingStatus,
  DocumentVisibility,
  Role,
} from "@prisma/client"
import { toast } from "sonner"
import { cn } from "cn"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  FileText,
  Upload,
  Download,
  Trash2,
  RefreshCw,
  Search,
  Lock,
  Globe,
  Users,
  NewspaperIcon,
  PlusIcon,
} from "lucide-react"
import { PageHeader } from "@/components/layout/page-header"
import {
  uploadDocumentAction,
  replaceDocumentAction,
  deleteDocumentAction,
} from "./actions"

interface DocumentItem {
  id: string
  title: string
  description: string | null
  category: string
  tags: string[]
  visibility: DocumentVisibility
  ownerUserId: string
  indexingStatus?: DocumentIndexingStatus
  updatedAt: Date
  owner: {
    name: string
    email: string
  }
  versions: Array<{
    id: string
    versionNumber: number
    fileName: string
    sizeBytes: number
    mimeType: string
  }>
}

export function DocumentsClient({
  documents,
  currentUser,
}: {
  documents: DocumentItem[]
  currentUser: { id: string; role: Role }
}) {
  const [search, setSearch] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("")
  const [uploadOpen, setUploadOpen] = useState(false)
  const [replaceTarget, setReplaceTarget] = useState<DocumentItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [reindexingId, setReindexingId] = useState<string | null>(null)

  const handleReindex = async (docId: string) => {
    setReindexingId(docId)
    try {
      const res = await fetch(`/api/documents/${docId}/reindex`, {
        method: "POST",
      })
      const data = await res.json()
      if (!res.ok)
        throw new Error(data.error || "Could not refresh the search index.")
      toast.success(data.message || "Search index refreshed")
      window.location.reload()
    } catch (err: unknown) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not refresh the search index."
      )
    } finally {
      setReindexingId(null)
    }
  }

  const getIndexingBadge = (status?: DocumentIndexingStatus) => {
    switch (status) {
      case DocumentIndexingStatus.INDEXED:
        return (
          <Badge
            variant="outline"
            className="border-emerald-500/40 bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-400"
          >
            Indexed
          </Badge>
        )
      case DocumentIndexingStatus.PENDING:
        return (
          <Badge
            variant="outline"
            className="border-amber-500/40 bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-400"
          >
            Pending
          </Badge>
        )
      case DocumentIndexingStatus.FAILED:
        return (
          <Badge
            variant="outline"
            className="border-destructive/40 bg-destructive/10 text-[10px] text-destructive"
          >
            Failed
          </Badge>
        )
      case DocumentIndexingStatus.NOT_INDEXED:
      default:
        return (
          <Badge
            variant="outline"
            className="text-[10px] text-muted-foreground"
          >
            Not indexed
          </Badge>
        )
    }
  }

  // Derive unique categories
  const categories = Array.from(new Set(documents.map((d) => d.category)))

  const filteredDocs = documents.filter((doc) => {
    const matchesCategory =
      !selectedCategory || doc.category === selectedCategory
    const q = search.toLowerCase()
    const matchesSearch =
      !search ||
      doc.title.toLowerCase().includes(q) ||
      (doc.description && doc.description.toLowerCase().includes(q)) ||
      doc.tags.some((t) => t.toLowerCase().includes(q))
    return matchesCategory && matchesSearch
  })

  const handleUpload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitting(true)
    const formData = new FormData(e.currentTarget)

    const res = await uploadDocumentAction(undefined, formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message)
      setUploadOpen(false)
    }
  }

  const handleReplace = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!replaceTarget) return
    setIsSubmitting(true)
    const formData = new FormData(e.currentTarget)
    formData.set("documentId", replaceTarget.id)

    const res = await replaceDocumentAction(undefined, formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message)
      setReplaceTarget(null)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setIsSubmitting(true)
    const formData = new FormData()
    formData.set("documentId", deleteTarget.id)

    const res = await deleteDocumentAction(formData)
    setIsSubmitting(false)

    if (!res.success) {
      toast.error(res.error)
    } else {
      toast.success(res.message)
      setDeleteTarget(null)
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const getVisibilityIcon = (v: DocumentVisibility) => {
    switch (v) {
      case DocumentVisibility.ALL_EMPLOYEES:
        return (
          <Tooltip>
            <TooltipTrigger asChild>
              <Globe className="size-3.5 text-emerald-500" />
            </TooltipTrigger>
            <TooltipContent>Visible to all employees</TooltipContent>
          </Tooltip>
        )
      case DocumentVisibility.MANAGERS_ADMINS:
        return (
          <Tooltip>
            <TooltipTrigger asChild>
              <Users className="size-3.5 text-blue-500" />
            </TooltipTrigger>
            <TooltipContent>Managers and administrators</TooltipContent>
          </Tooltip>
        )
      case DocumentVisibility.RESTRICTED:
        return (
          <Tooltip>
            <TooltipTrigger asChild>
              <Lock className="size-3.5 text-amber-500" />
            </TooltipTrigger>
            <TooltipContent>Restricted access</TooltipContent>
          </Tooltip>
        )
    }
  }

  const canManage = (doc: DocumentItem) => {
    return (
      currentUser.role === Role.SYSTEM_ADMIN ||
      doc.ownerUserId === currentUser.id
    )
  }

  const canUpload =
    currentUser.role === Role.SYSTEM_ADMIN || currentUser.role === Role.MANAGER

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Documents"
        description="Access company policies, templates, contracts, and HR documents."
        pageKey="documents"
      >
        {canUpload && (
          <Button onClick={() => setUploadOpen(true)}>
            <Upload data-icon="inline-start" />
            Upload document
          </Button>
        )}
      </PageHeader>

      {/* Search and Filters */}
      <div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <InputGroup className="max-w-md flex-1">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Search documents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </InputGroup>

        <Select
          value={selectedCategory || "all"}
          onValueChange={(value) =>
            setSelectedCategory(value === "all" ? "" : value)
          }
        >
          <SelectTrigger className="w-52">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              All categories ({documents.length})
            </SelectItem>
            {categories.map((cat) => (
              <SelectItem key={cat} value={cat}>
                {cat}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <FileText className="size-4 text-primary" />
              Documents ({filteredDocs.length})
            </CardTitle>
            <Badge variant="outline" className="font-normal">
              Secure storage
            </Badge>
          </div>
          <CardDescription>Downloads expire after 60 seconds.</CardDescription>
        </CardHeader>
        <CardContent>
          {filteredDocs.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileText />
                </EmptyMedia>
                <EmptyTitle>No documents found</EmptyTitle>
                <EmptyDescription>
                  Upload a policy, template, contract, or employee handbook.
                </EmptyDescription>
              </EmptyHeader>
              {canUpload && (
                <EmptyContent>
                  <Button size="sm" onClick={() => setUploadOpen(true)}>
                    <Upload data-icon="inline-start" />
                    Upload document
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Version</TableHead>
                    <TableHead>AI indexing</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Access</TableHead>
                    <TableHead>Uploaded by</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDocs.map((doc) => {
                    const latest = doc.versions[0]
                    return (
                      <TableRow key={doc.id}>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium text-foreground">
                              {doc.title}
                            </span>
                            {doc.description && (
                              <span className="max-w-xs truncate text-xs text-muted-foreground">
                                {doc.description}
                              </span>
                            )}
                            {doc.tags.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {doc.tags.map((t) => (
                                  <span
                                    key={t}
                                    className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                                  >
                                    #{t}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className="text-xs font-normal"
                          >
                            {doc.category}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          v{latest?.versionNumber || 1}
                        </TableCell>
                        <TableCell>
                          {getIndexingBadge(doc.indexingStatus)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {latest ? formatFileSize(latest.sizeBytes) : "—"}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            {getVisibilityIcon(doc.visibility)}
                            <span className="text-muted-foreground capitalize">
                              {doc.visibility.replace("_", " ").toLowerCase()}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {doc.owner.name}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            {currentUser.role === Role.SYSTEM_ADMIN && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    disabled={reindexingId === doc.id}
                                    onClick={() => handleReindex(doc.id)}
                                    className="h-8 px-2 text-xs"
                                  >
                                    <RefreshCw
                                      className={cn(
                                        "size-3.5",
                                        reindexingId === doc.id &&
                                          "animate-spin text-primary"
                                      )}
                                    />
                                    <span className="sr-only">
                                      Refresh search index
                                    </span>
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                  Refresh AI search index
                                </TooltipContent>
                              </Tooltip>
                            )}

                            <Button asChild variant="ghost" size="sm">
                              <a
                                href={`/api/documents/${doc.id}/download`}
                                download
                                target="_blank"
                                rel="noreferrer"
                              >
                                <Download data-icon="inline-start" />
                                Download
                              </a>
                            </Button>

                            {canManage(doc) && (
                              <>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      onClick={() => setReplaceTarget(doc)}
                                      aria-label="Upload new version"
                                    >
                                      <PlusIcon />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    Upload new version
                                  </TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      className="text-destructive hover:text-destructive"
                                      onClick={() => setDeleteTarget(doc)}
                                      aria-label="Delete document"
                                    >
                                      <Trash2 />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    Delete document
                                  </TooltipContent>
                                </Tooltip>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Upload Dialog */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleUpload}>
            <DialogHeader>
              <DialogTitle>Upload document</DialogTitle>
              <DialogDescription>
                Upload a PDF, DOCX, or TXT file up to 20 MB.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-4 py-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="upload-file">File</Label>
                <Input
                  id="upload-file"
                  name="file"
                  type="file"
                  accept=".pdf,.docx,.txt"
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="upload-title">Document title</Label>
                <Input
                  id="upload-title"
                  name="title"
                  placeholder="e.g. Employee Handbook 2026"
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="upload-cat">Category</Label>
                <Input
                  id="upload-cat"
                  name="category"
                  placeholder="e.g. Policies, Contracts, Onboarding"
                  defaultValue="Policies"
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="upload-vis">Visibility</Label>
                <Select
                  name="visibility"
                  defaultValue={DocumentVisibility.ALL_EMPLOYEES}
                >
                  <SelectTrigger id="upload-vis" className="w-full">
                    <SelectValue placeholder="Select visibility" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={DocumentVisibility.ALL_EMPLOYEES}>
                      All employees
                    </SelectItem>
                    <SelectItem value={DocumentVisibility.MANAGERS_ADMINS}>
                      Managers and administrators
                    </SelectItem>
                    <SelectItem value={DocumentVisibility.RESTRICTED}>
                      Restricted access
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="upload-tags">Tags (comma-separated)</Label>
                <Input
                  id="upload-tags"
                  name="tags"
                  placeholder="handbook, benefits, legal"
                />
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="upload-desc">Description (optional)</Label>
                <Textarea
                  id="upload-desc"
                  name="description"
                  placeholder="Summary of document purpose..."
                  rows={2}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setUploadOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Uploading..." : "Upload document"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Replace Version Dialog */}
      <Dialog
        open={!!replaceTarget}
        onOpenChange={(open) => !open && setReplaceTarget(null)}
      >
        <DialogContent>
          {replaceTarget && (
            <form onSubmit={handleReplace}>
              <DialogHeader>
                <DialogTitle>Upload new version</DialogTitle>
                <DialogDescription>
                  Replace the current file for{" "}
                  <strong>{replaceTarget.title}</strong>. Previous versions are
                  retained.
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-4 py-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="replace-file">Select updated file</Label>
                  <Input
                    id="replace-file"
                    name="file"
                    type="file"
                    accept=".pdf,.docx,.txt"
                    required
                  />
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setReplaceTarget(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Uploading..." : "Upload version"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent>
          {deleteTarget && (
            <div>
              <DialogHeader>
                <DialogTitle>Delete document</DialogTitle>
                <DialogDescription>
                  Delete <strong>{deleteTarget.title}</strong>?
                </DialogDescription>
              </DialogHeader>
              <div className="py-4 text-sm text-muted-foreground">
                The document will be removed from employee view. File versions
                and download history are retained for audit.
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setDeleteTarget(null)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Deleting..." : "Delete document"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
