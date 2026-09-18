import { useRef, useState } from "react";
import { DatabaseBackup, FileDown, FileUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  buildBackup,
  downloadFile,
  mergeBackup,
  previewBackup,
  type BackupPreview,
} from "@/lib/persistence";
import type { ImportSummary, StudyBuddyData } from "@/lib/types";

interface BackupPanelProps {
  data: StudyBuddyData;
  onImport: (next: StudyBuddyData) => void;
}

export function BackupPanel({ data, onImport }: BackupPanelProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  const exportAll = () => {
    downloadFile(
      `yt-study-buddy-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(buildBackup(data), null, 2),
      "application/json",
    );
    toast.success("Backup exported.");
  };

  const readFile = async (file: File) => {
    const result = previewBackup(await file.text());
    setSummary(null);
    setPreview(result);
    if (!result.valid) toast.error(result.error ?? "That backup can't be read.");
  };

  const confirmImport = () => {
    if (!preview?.backup) return;
    const { data: merged, summary: result } = mergeBackup(data, preview.backup);
    onImport(merged);
    setSummary(result);
    toast.success(`Imported ${result.imported} records.`);
  };

  return (
    <section className="rounded-lg border border-border/80 bg-card/70 p-5 shadow-sm backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <DatabaseBackup className="size-4 text-primary" />
          Local backup
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={exportAll}>
            <FileDown className="size-4" />
            Export JSON backup
          </Button>
          <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
            <FileUp className="size-4" />
            Import backup
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void readFile(file);
              e.target.value = "";
            }}
          />
        </div>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        Everything is stored in this browser. Exports never include your API key, and importing
        only ever adds records — nothing is deleted or overwritten.
      </p>

      <Dialog
        open={Boolean(preview)}
        onOpenChange={(open) => {
          if (!open) {
            setPreview(null);
            setSummary(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Backup preview</DialogTitle>
            <DialogDescription>
              Review what this file contains before importing.
            </DialogDescription>
          </DialogHeader>

          {preview?.valid ? (
            <ul className="space-y-1 text-sm">
              <li>
                Workspace: <span className="font-medium">{preview.workspaceTitle}</span>
              </li>
              <li>Videos: {preview.videoCount}</li>
              <li>Transcripts: {preview.transcriptCount}</li>
              <li>Notes: {preview.noteCount}</li>
            </ul>
          ) : (
            <p className="text-sm text-destructive">{preview?.error}</p>
          )}

          {summary ? (
            <div className="rounded-lg border border-border bg-secondary/40 p-3 text-sm">
              <p className="font-medium">Import summary</p>
              <p className="mt-1 text-muted-foreground">
                Imported {summary.imported} • Skipped {summary.skipped} • Conflicts{" "}
                {summary.conflicts} • Invalid {summary.invalid}
              </p>
            </div>
          ) : null}

          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setPreview(null);
                setSummary(null);
              }}
            >
              Close
            </Button>
            <Button onClick={confirmImport} disabled={!preview?.valid || Boolean(summary)}>
              Import
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
