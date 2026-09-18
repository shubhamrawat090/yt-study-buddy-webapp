import { ArrowUpToLine, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface MigrateDialogProps {
  open: boolean;
  videoCount: number;
  transcriptCount: number;
  noteCount: number;
  busy: boolean;
  onMigrate: () => void;
  onDiscard: () => void;
}

export function MigrateDialog({
  open,
  videoCount,
  transcriptCount,
  noteCount,
  busy,
  onMigrate,
  onDiscard,
}: MigrateDialogProps) {
  return (
    <Dialog open={open}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Welcome back — move your workspace in?</DialogTitle>
          <DialogDescription>
            This browser has unsynced data. You can copy it into your account so it follows you
            everywhere.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-1 text-sm text-muted-foreground">
          <li>
            {videoCount} video{videoCount === 1 ? "" : "s"}
          </li>
          <li>
            {transcriptCount} transcript{transcriptCount === 1 ? "" : "s"}
          </li>
          <li>
            {noteCount} saved note{noteCount === 1 ? "" : "s"}
          </li>
        </ul>
        <p className="text-xs text-muted-foreground">
          Your local copy stays on this browser as a backup either way.
        </p>
        <DialogFooter>
          <Button variant="ghost" onClick={onDiscard} disabled={busy}>
            <X className="size-4" />
            Start fresh
          </Button>
          <Button onClick={onMigrate} disabled={busy}>
            <ArrowUpToLine className="size-4" />
            Move my data
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
