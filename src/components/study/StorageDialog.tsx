import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  Check,
  Cloud,
  Copy,
  Download,
  HardDrive,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  Server,
  Upload,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { CUSTOM_SETUP_SQL } from "@/lib/custom-remote";
import { buildBackup, downloadFile, normalizeData } from "@/lib/persistence";
import type { RemoteConfig, RemoteTarget, StudyBuddyData, SyncState } from "@/lib/types";

interface StorageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  remote: RemoteConfig;
  onChangeRemote: (config: RemoteConfig) => void;
  target: RemoteTarget;
  syncState: SyncState;
  syncError: string | null;
  lastSyncedAt: string | null;
  online: boolean;
  signedIn: boolean;
  email: string | null;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  data: StudyBuddyData;
  onImport: (data: StudyBuddyData) => void;
}

const OPTIONS: Array<{
  value: RemoteTarget;
  label: string;
  hint: string;
  icon: typeof HardDrive;
}> = [
  {
    value: "none",
    label: "This browser only",
    hint: "Everything stays in local storage. Works offline, nothing is sent anywhere.",
    icon: HardDrive,
  },
  {
    value: "builtin",
    label: "Built-in account",
    hint: "Sign in with an email and back up to the app's own database.",
    icon: Cloud,
  },
  {
    value: "custom",
    label: "My own database",
    hint: "Back up to a Supabase project you own, using your URL and key.",
    icon: Server,
  },
];

export function StorageDialog({
  open,
  onOpenChange,
  remote,
  onChangeRemote,
  target,
  syncState,
  syncError,
  lastSyncedAt,
  online,
  signedIn,
  email,
  onOpenAuth,
  onSignOut,
  onSyncNow,
  data,
  onImport,
}: StorageDialogProps) {
  const [url, setUrl] = useState(remote.supabaseUrl);
  const [key, setKey] = useState(remote.supabaseKey);
  const fileRef = useRef<HTMLInputElement>(null);

  const select = (value: RemoteTarget) =>
    onChangeRemote({ ...remote, target: value, supabaseUrl: url.trim(), supabaseKey: key.trim() });

  const saveCustom = () => {
    const trimmed = url.trim().replace(/\/+$/, "");
    if (!/^https?:\/\//.test(trimmed) || !key.trim()) {
      toast.error("Add both your project URL and its key.");
      return;
    }
    onChangeRemote({ ...remote, target: "custom", supabaseUrl: trimmed, supabaseKey: key.trim() });
    toast.success("Destination saved. Press Sync now to connect.");
  };

  const exportJson = () => {
    downloadFile(
      `yt-study-buddy-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(buildBackup(data), null, 2),
      "application/json",
    );
  };

  const importJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as { data?: StudyBuddyData };
      const payload = parsed?.data ?? (parsed as unknown as StudyBuddyData);
      if (!payload?.workspace) throw new Error("bad file");
      onImport(normalizeData(payload));
      toast.success("Workspace loaded from the file.");
      onOpenChange(false);
    } catch {
      toast.error("That file isn't a YT Study-Buddy backup.");
    }
  };

  const busy = syncState === "loading" || syncState === "saving";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Where your data is kept</DialogTitle>
          <DialogDescription>
            Your work always lives in this browser and keeps working offline. A backup
            destination is optional.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = remote.target === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => select(option.value)}
                className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition ${
                  active ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                }`}
              >
                <Icon className={`mt-0.5 size-4 ${active ? "text-primary" : "text-muted-foreground"}`} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    {option.label}
                    {active ? <Check className="size-3.5 text-primary" /> : null}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{option.hint}</span>
                </span>
              </button>
            );
          })}
        </div>

        {remote.target === "builtin" ? (
          <div className="rounded-lg border border-border p-3">
            {signedIn ? (
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-sm text-muted-foreground">Signed in as {email}</p>
                <Button variant="outline" size="sm" onClick={onSignOut}>
                  <LogOut className="mr-1.5 size-3.5" /> Sign out
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">Sign in to enable this backup.</p>
                <Button size="sm" onClick={onOpenAuth}>
                  <LogIn className="mr-1.5 size-3.5" /> Sign in
                </Button>
              </div>
            )}
          </div>
        ) : null}

        {remote.target === "custom" ? (
          <div className="space-y-3 rounded-lg border border-border p-3">
            <div className="space-y-1.5">
              <Label htmlFor="db-url">Your project URL</Label>
              <Input
                id="db-url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://yourproject.supabase.co"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="db-key">Your project key</Label>
              <Input
                id="db-key"
                type="password"
                value={key}
                onChange={(event) => setKey(event.target.value)}
                placeholder="publishable / anon key"
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void navigator.clipboard.writeText(CUSTOM_SETUP_SQL);
                  toast.success("Setup script copied. Run it in your project once.");
                }}
              >
                <Copy className="mr-1.5 size-3.5" /> Copy setup script
              </Button>
              <Button size="sm" onClick={saveCustom}>
                Save destination
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Your URL and key stay in this browser only.
            </p>
          </div>
        ) : null}

        {target !== "none" ? (
          <div className="space-y-3 rounded-lg border border-border p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">Back up automatically</p>
                <p className="text-xs text-muted-foreground">
                  Saves in the background a few seconds after you stop editing.
                </p>
              </div>
              <Switch
                checked={remote.autoSync}
                onCheckedChange={(autoSync) => onChangeRemote({ ...remote, autoSync })}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                {!online
                  ? "Offline — changes are kept here and sent when you're back."
                  : lastSyncedAt
                    ? `Last synced ${new Date(lastSyncedAt).toLocaleString()}`
                    : "Not synced yet."}
              </p>
              <Button size="sm" variant="secondary" onClick={onSyncNow} disabled={busy || !online}>
                {busy ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="mr-1.5 size-3.5" />
                )}
                Sync now
              </Button>
            </div>
            {syncError ? <p className="text-xs text-destructive">{syncError}</p> : null}
          </div>
        ) : (
          <Badge variant="outline" className="w-fit gap-1.5 border-border py-1.5 text-muted-foreground">
            <HardDrive className="size-3.5" /> Saved in this browser
          </Badge>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <p className="text-xs text-muted-foreground">Or keep a copy as a JSON file</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportJson}>
              <Download className="mr-1.5 size-3.5" /> Export
            </Button>
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload className="mr-1.5 size-3.5" /> Load file
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void importJson(file);
              }}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
