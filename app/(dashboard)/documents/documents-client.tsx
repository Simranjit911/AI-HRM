"use client";

import { useState } from "react";
import { DocumentVisibility, Role } from "@prisma/client";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  Shield,
  FileCheck,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import {
  uploadDocumentAction,
  replaceDocumentAction,
  deleteDocumentAction,
} from "./actions";

interface DocumentItem {
  id: string;
  title: string;
  description: string | null;
  category: string;
  tags: string[];
  visibility: DocumentVisibility;
  ownerUserId: string;
  updatedAt: Date;
  owner: {
    name: string;
    email: string;
  };
  versions: Array<{
    id: string;
    versionNumber: number;
    fileName: string;
    sizeBytes: number;
    mimeType: string;
  }>;
}

export function DocumentsClient({
  documents,
  currentUser,
}: {
  documents: DocumentItem[];
  currentUser: { id: string; role: Role };
}) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [replaceTarget, setReplaceTarget] = useState<DocumentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Derive unique categories
  const categories = Array.from(new Set(documents.map((d) => d.category)));

  const filteredDocs = documents.filter((doc) => {
    const matchesCategory = !selectedCategory || doc.category === selectedCategory;
    const q = search.toLowerCase();
    const matchesSearch =
      !search ||
      doc.title.toLowerCase().includes(q) ||
      (doc.description && doc.description.toLowerCase().includes(q)) ||
      doc.tags.some((t) => t.toLowerCase().includes(q));
    return matchesCategory && matchesSearch;
  });

  const handleUpload = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);

    const res = await uploadDocumentAction(undefined, formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message);
      setUploadOpen(false);
    }
  };

  const handleReplace = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!replaceTarget) return;
    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    formData.set("documentId", replaceTarget.id);

    const res = await replaceDocumentAction(undefined, formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message);
      setReplaceTarget(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsSubmitting(true);
    const formData = new FormData();
    formData.set("documentId", deleteTarget.id);

    const res = await deleteDocumentAction(formData);
    setIsSubmitting(false);

    if (!res.success) {
      toast.error(res.error);
    } else {
      toast.success(res.message);
      setDeleteTarget(null);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getVisibilityIcon = (v: DocumentVisibility) => {
    switch (v) {
      case DocumentVisibility.ALL_EMPLOYEES:
        return (
          <span title="Visible to All Employees">
            <Globe className="h-3 w-3 text-emerald-500" />
          </span>
        );
      case DocumentVisibility.MANAGERS_ADMINS:
        return (
          <span title="Visible to Managers & Admins">
            <Users className="h-3 w-3 text-blue-500" />
          </span>
        );
      case DocumentVisibility.RESTRICTED:
        return (
          <span title="Restricted Access">
            <Lock className="h-3 w-3 text-amber-500" />
          </span>
        );
    }
  };

  const canManage = (doc: DocumentItem) => {
    return currentUser.role === Role.SYSTEM_ADMIN || doc.ownerUserId === currentUser.id;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Document Management"
        description="Access official company policies, templates, contracts, and HR materials securely."
        pageKey="documents"
      >
        {(currentUser.role === Role.SYSTEM_ADMIN || currentUser.role === Role.MANAGER) && (
          <Button onClick={() => setUploadOpen(true)} className="gap-2 h-8 text-xs">
            <Upload className="h-4 w-4" />
            Upload Document
          </Button>
        )}
      </PageHeader>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search documents by title, tags..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 text-sm"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-xs"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            <option value="">All Categories ({documents.length})</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              Repository Documents ({filteredDocs.length})
            </CardTitle>
            <Badge variant="outline" className="text-xs font-normal">
              Encrypted Private Storage
            </Badge>
          </div>
          <CardDescription>
            Download links are short-lived and authorized server-side per request
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredDocs.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-10 text-center border rounded-lg border-dashed">
              <FileText className="h-10 w-10 text-muted-foreground/40 mb-3" />
              <h3 className="text-sm font-semibold text-foreground">No documents found</h3>
              <p className="text-xs text-muted-foreground max-w-sm mt-1">
                Upload your first policy, guidelines, or employee handbook document.
              </p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Document Title</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Version</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Access</TableHead>
                    <TableHead>Uploaded By</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDocs.map((doc) => {
                    const latest = doc.versions[0];
                    return (
                      <TableRow key={doc.id}>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium text-foreground">{doc.title}</span>
                            {doc.description && (
                              <span className="text-xs text-muted-foreground truncate max-w-xs">
                                {doc.description}
                              </span>
                            )}
                            {doc.tags.length > 0 && (
                              <div className="flex gap-1 mt-1 flex-wrap">
                                {doc.tags.map((t) => (
                                  <span
                                    key={t}
                                    className="text-[10px] bg-muted px-1.5 py-0.2 rounded text-muted-foreground"
                                  >
                                    #{t}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs font-normal">
                            {doc.category}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs font-mono">
                          v{latest?.versionNumber || 1}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {latest ? formatFileSize(latest.sizeBytes) : "—"}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5 text-xs">
                            {getVisibilityIcon(doc.visibility)}
                            <span className="text-[11px] text-muted-foreground capitalize">
                              {doc.visibility.replace("_", " ").toLowerCase()}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {doc.owner.name}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button asChild size="sm" variant="ghost" className="h-7 text-xs gap-1">
                              <a
                                href={`/api/documents/${doc.id}/download`}
                                download
                                target="_blank"
                                rel="noreferrer"
                              >
                                <Download className="h-3.5 w-3.5" />
                                Download
                              </a>
                            </Button>

                            {canManage(doc) && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-xs"
                                  onClick={() => setReplaceTarget(doc)}
                                  title="Upload new version"
                                >
                                  <RefreshCw className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-xs text-destructive hover:bg-destructive/10"
                                  onClick={() => setDeleteTarget(doc)}
                                  title="Delete document"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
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
              <DialogTitle>Upload Document</DialogTitle>
              <DialogDescription>
                Add a new file to the document store. Supported formats: PDF, DOCX, TXT (Max 20MB).
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="upload-file">File</Label>
                <Input
                  id="upload-file"
                  name="file"
                  type="file"
                  accept=".pdf,.docx,.txt"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="upload-title">Document Title</Label>
                <Input
                  id="upload-title"
                  name="title"
                  placeholder="e.g. Employee Handbook 2026"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="upload-cat">Category</Label>
                <Input
                  id="upload-cat"
                  name="category"
                  placeholder="e.g. Policies, Contracts, Onboarding"
                  defaultValue="Policies"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="upload-vis">Visibility</Label>
                <select
                  id="upload-vis"
                  name="visibility"
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  defaultValue={DocumentVisibility.ALL_EMPLOYEES}
                >
                  <option value={DocumentVisibility.ALL_EMPLOYEES}>
                    All Employees (Entire Organization)
                  </option>
                  <option value={DocumentVisibility.MANAGERS_ADMINS}>
                    Managers and Administrators Only
                  </option>
                  <option value={DocumentVisibility.RESTRICTED}>
                    Restricted (Explicit Grants Only)
                  </option>
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="upload-tags">Tags (Comma-separated)</Label>
                <Input
                  id="upload-tags"
                  name="tags"
                  placeholder="handbook, benefits, legal"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="upload-desc">Description (Optional)</Label>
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
                {isSubmitting ? "Uploading..." : "Upload Document"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Replace Version Dialog */}
      <Dialog open={!!replaceTarget} onOpenChange={(open) => !open && setReplaceTarget(null)}>
        <DialogContent>
          {replaceTarget && (
            <form onSubmit={handleReplace}>
              <DialogHeader>
                <DialogTitle>Upload Replacement Version</DialogTitle>
                <DialogDescription>
                  Upload a new version for <strong>{replaceTarget.title}</strong>. Previous versions
                  are preserved with immutable audit history.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="replace-file">Select Updated File</Label>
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
                  {isSubmitting ? "Uploading..." : "Upload Version"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          {deleteTarget && (
            <div>
              <DialogHeader>
                <DialogTitle>Delete Document</DialogTitle>
                <DialogDescription>
                  Are you sure you want to soft-delete <strong>{deleteTarget.title}</strong>?
                </DialogDescription>
              </DialogHeader>
              <div className="py-4 text-sm text-muted-foreground">
                The document will be removed from employee listings. File versions and download logs
                are maintained for compliance and audit logs.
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
                  {isSubmitting ? "Deleting..." : "Delete Document"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
