import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  Check,
  Cloud,
  Download,
  HardDrive,
  ListChecks,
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

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Self-contained page shown inside the setup-steps iframe, themed to match the app. */
function buildSetupDoc(sql: string, dark: boolean): string {
  const bg = dark ? "#0F172A" : "#F8FAFC";
  const surface = dark ? "#1E293B" : "#FFFFFF";
  const text = dark ? "#F8FAFC" : "#0F172A";
  const muted = dark ? "#94A3B8" : "#64748B";
  const border = dark ? "#334155" : "#E2E8F0";
  const accent = dark ? "#818CF8" : "#6366F1";
  const steps = [
    "Create a free account at supabase.com and press \u201CNew project\u201D (any name and password are fine \u2014 the free plan is enough).",
    "Inside your project, click \u201CSQL Editor\u201D in the left sidebar, press \u201CNew query\u201D, paste the setup script into the box, and press \u201CRun\u201D.",
    "Get your Project URL: click the gear icon \u201CProject Settings\u201D at the bottom-left of your project, open \u201CData API\u201D, and copy the address under \u201CProject URL\u201D. It looks like https://abcd1234.supabase.co.",
    "Get your key: in Project Settings, open \u201CAPI Keys\u201D and copy the \u201CPublishable key\u201D (it starts with sb_publishable_). Older projects call it the \u201Canon\u201D key \u2014 also fine. Never use the one called \u201Csecret\u201D or \u201Cservice_role\u201D \u2014 that one must stay private.",
    "Paste the URL and the key into the two boxes on the left, press \u201CSave destination\u201D, then \u201CSync now\u201D.",
  ];
  const stepTwoButtons = `
    <span class="step2-actions">
      <button id="toggle" type="button" aria-expanded="false">Setup Script \u25B8</button>
      <button id="copy" type="button">Copy script</button>
    </span>`;
  const scriptBox = `
    <div class="script" id="script">
      <div class="script-head">
        <span>SETUP SCRIPT</span>
        <button id="copy2" type="button">Copy script</button>
      </div>
      <pre id="sql">${escapeHtml(sql)}</pre>
    </div>`;
  const renderedSteps = steps
    .map((step, index) =>
      index === 1
        ? `<li class="step2"><div class="step2-row"><span class="step2-text">${escapeHtml(step)}</span>${stepTwoButtons}</div>${scriptBox}</li>`
        : `<li>${escapeHtml(step)}</li>`,
    )
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body { margin: 0; padding: 14px 16px; background: ${bg}; color: ${text};
      font-family: Manrope, ui-sans-serif, system-ui, sans-serif; font-size: 13px; line-height: 1.55; }
    h3 { margin: 0 0 10px; font-size: 13px; font-weight: 700; letter-spacing: 0.01em; }
    ol { margin: 0 0 12px; padding-left: 20px; }
    li { margin-bottom: 5px; color: ${text}; }
    li::marker { color: ${accent}; font-weight: 700; }
    li.step2 { display: block; }
    .step2-row { display: flex; align-items: flex-start; gap: 10px; }
    .step2-text { flex: 1; min-width: 0; }
    .step2-actions { display: flex; gap: 6px; flex-shrink: 0; padding-top: 1px; }
    button { border: 1px solid ${accent}; border-radius: 6px; padding: 3px 9px; font-size: 11px; font-weight: 700;
      cursor: pointer; white-space: nowrap; background: transparent; color: ${accent}; }
    button:hover { background: ${accent}; color: #fff; }
    button.copied { border-color: ${muted}; color: ${muted}; cursor: default; background: transparent; }
    .script { display: none; margin: 8px 0 4px; border: 1px solid ${border}; border-radius: 8px;
      background: ${surface}; overflow: hidden; }
    .script.open { display: block; }
    .script-head { display: flex; align-items: center; justify-content: space-between;
      padding: 6px 10px; border-bottom: 1px solid ${border}; }
    .script-head span { font-size: 11px; font-weight: 700; color: ${muted}; letter-spacing: 0.04em; }
    pre { margin: 0; padding: 10px 12px; overflow: auto; max-height: 170px;
      font-family: ui-monospace, "JetBrains Mono", Menlo, monospace; font-size: 11.5px; line-height: 1.6;
      color: ${text}; white-space: pre; }
    .note { margin: 10px 0 0; color: ${muted}; font-size: 11.5px; }
  </style></head><body>
    <h3>Set up your own database</h3>
    <ol>${renderedSteps}</ol>
    <div class="script" id="script">
      <div class="script-head">
        <span>SETUP SCRIPT</span>
        <button id="copy2" type="button">Copy script</button>
      </div>
      <pre id="sql">${escapeHtml(sql)}</pre>
    </div>
    <p class="note">You only run the script once. The publishable key is safe to keep in your browser \u2014 it can only touch the table the script above created. Your URL and key never leave this browser.</p>
    <script>
      var sqlText = ${JSON.stringify(sql)};
      var scriptBox = document.getElementById("script");
      var toggle = document.getElementById("toggle");
      toggle.addEventListener("click", function () {
        var open = scriptBox.classList.toggle("open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        toggle.textContent = open ? "Setup Script \\u25BE" : "Setup Script \\u25B8";
        if (open) scriptBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      function wireCopy(id) {
        document.getElementById(id).addEventListener("click", function () {
          var done = function () {
            this.textContent = "Copied";
            this.classList.add("copied");
            var b = this;
            setTimeout(function () { b.textContent = "Copy script"; b.classList.remove("copied"); }, 2000);
          };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(sqlText).then(done.bind(this), function () { fallback.call(this); }.bind(this));
          } else { fallback.call(this); }
          function fallback() {
            var ta = document.createElement("textarea");
            ta.value = sqlText; document.body.appendChild(ta); ta.select();
            try { document.execCommand("copy"); done.call(this); } catch (e) {}
            document.body.removeChild(ta);
          }
        });
      }
      wireCopy("copy");
      wireCopy("copy2");
    <\/script>
  </body></html>`;
}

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
  const [showSteps, setShowSteps] = useState(false);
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
                aria-expanded={showSteps}
                onClick={() => setShowSteps((open) => !open)}
              >
                <ListChecks className="mr-1.5 size-3.5" /> Setup steps
              </Button>
              <Button size="sm" onClick={saveCustom}>
                Save destination
              </Button>
            </div>
            {showSteps ? (
              <iframe
                title="How to set up your own database"
                srcDoc={buildSetupDoc(
                  CUSTOM_SETUP_SQL,
                  typeof document !== "undefined" &&
                    document.documentElement.classList.contains("dark"),
                )}
                className="h-[34rem] w-full rounded-md border border-border bg-background"
              />
            ) : null}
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
