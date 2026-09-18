import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  Cloud,
  Download,
  Eye,
  EyeOff,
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
import { backendInfo, pingBackend } from "@/lib/api-client";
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
    `Create a free account at <strong>supabase.com</strong> and press <strong>New project</strong> (any name and password are fine \u2014 the free plan is enough).`,
    `Inside your project, click <strong>SQL Editor</strong> in the left sidebar, press <strong>New query</strong>, paste the setup script into the box, and press <strong>Run</strong>.`,
    `Get your <strong>Project URL</strong>: click the gear icon <strong>Project Settings</strong> at the bottom-left of your project, open <strong>Data API</strong>, and copy the address under <strong>Project URL</strong>. It looks like <code>https://abcd1234.supabase.co</code>. If the address ends with <code>/rest/v1</code>, delete that part \u2014 the app adds it for you.`,
    `Get your key: in <strong>Project Settings</strong>, open <strong>API Keys</strong> and copy the <strong>Publishable key</strong> (it starts with <code>sb_publishable_</code>). Older projects call it the <strong>anon</strong> key \u2014 also fine. Never use the one called <strong>secret</strong> or <strong>service_role</strong> \u2014 that one must stay private.`,
    `Paste the URL and the key into the two boxes on the left, press <strong>Save destination</strong>, then <strong>Sync now</strong>.`,
  ];
  const scriptBox = `
    <div class="script" id="script">
      <button id="toggle" type="button" class="script-head" aria-expanded="false"
        title="Click to show or hide the setup script">
        <span class="script-title"><span class="chev" id="chev">\u25B8</span> SETUP SCRIPT</span>
        <span id="copy" type="button" class="copy-btn" role="button">Copy script</span>
      </button>
      <div class="script-body">
        <pre id="sql">${escapeHtml(sql)}</pre>
      </div>
    </div>`;
  const renderedSteps = (from: number, to: number) =>
    steps
      .slice(from, to)
      .map((step) => `<li>${step}</li>`)
      .join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    html { overflow-y: auto; }
    body { margin: 0; padding: 14px 16px; background: ${bg}; color: ${text};
      font-family: Manrope, ui-sans-serif, system-ui, sans-serif; font-size: 13px; line-height: 1.55; }
    h3 { margin: 0 0 10px; font-size: 13px; font-weight: 700; letter-spacing: 0.01em; }
    ol { margin: 0 0 12px; padding-left: 20px; }
    li { margin-bottom: 12px; padding-right: 4px; color: ${text}; }
    li:last-child { margin-bottom: 2px; }
    li::marker { color: ${accent}; font-weight: 700; }
    li strong { color: ${accent}; font-weight: 700; }
    li code { font-family: ui-monospace, Menlo, monospace; font-size: 11.5px;
      color: ${text}; background: ${accent}1f; border-radius: 4px; padding: 1px 5px; }
    .script { margin: -4px 0 12px; border: 1px solid ${border}; border-radius: 8px;
      background: ${surface}; overflow: hidden; }
    .script-head { display: flex; align-items: center; justify-content: space-between;
      width: 100%; padding: 7px 10px; border: 0; background: transparent; cursor: pointer;
      font-family: inherit; text-align: left; }
    .script-head:hover { background: ${accent}14; }
    .script-title { font-size: 11px; font-weight: 700; color: ${accent}; letter-spacing: 0.05em;
      display: inline-flex; align-items: center; gap: 6px; }
    .chev { font-size: 10px; color: ${muted}; transition: transform 150ms ease; }
    .script.open .chev { transform: rotate(90deg); }
    .copy-btn { border: 1px solid ${accent}; border-radius: 6px; padding: 3px 9px; font-size: 11px;
      font-weight: 700; white-space: nowrap; background: transparent; color: ${accent}; cursor: pointer; }
    .copy-btn:hover { background: ${accent}; color: #fff; }
    .copy-btn.copied { border-color: ${muted}; color: ${muted}; cursor: default; background: transparent; }
    .script-body { display: none; border-top: 1px solid ${border}; }
    .script.open .script-body { display: block; }
    pre { margin: 0; padding: 10px 12px; overflow: auto; max-height: 170px;
      font-family: ui-monospace, "JetBrains Mono", Menlo, monospace; font-size: 11.5px; line-height: 1.6;
      color: ${text}; white-space: pre; }
    .note { margin: 10px 0 0; color: ${muted}; font-size: 11.5px; }
  </style></head><body>
    <h3>Set up your own database</h3>
    <ol>${renderedSteps(0, 2)}</ol>
    ${scriptBox}
    <ol start="3">${renderedSteps(2, 5)}</ol>
    <p class="note">You only run the script once. The publishable key is safe to keep in your browser \u2014 it can only touch the table the script above created. Your URL and key never leave this browser.</p>
    <script>
      var sqlText = ${JSON.stringify(sql)};
      var scriptBox = document.getElementById("script");
      var toggle = document.getElementById("toggle");
      var lastSent = 0;
      var pending = false;
      function postHeight() {
        // body.scrollHeight is the true content height; documentElement.scrollHeight
        // never reports less than the viewport, so shrinking would never register.
        var h = document.body.scrollHeight;
        if (Math.abs(h - lastSent) < 2) return;
        lastSent = h;
        parent.postMessage({ type: "setup-doc-height", height: h }, "*");
      }
      function queuePost() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(function () { pending = false; postHeight(); });
      }
      window.addEventListener("load", queuePost);
      window.addEventListener("resize", queuePost);
      setTimeout(queuePost, 50);
      toggle.addEventListener("click", function (e) {
        if (e.target.closest(".copy-btn")) return;
        var open = scriptBox.classList.toggle("open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        queuePost();
      });
      var copyBtn = document.getElementById("copy");
      copyBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        var done = function () {
          copyBtn.textContent = "Copied";
          copyBtn.classList.add("copied");
          setTimeout(function () { copyBtn.textContent = "Copy script"; copyBtn.classList.remove("copied"); }, 2000);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(sqlText).then(done, fallback);
        } else { fallback(); }
        function fallback() {
          var ta = document.createElement("textarea");
          ta.value = sqlText; document.body.appendChild(ta); ta.select();
          try { document.execCommand("copy"); done(); } catch (err) {}
          document.body.removeChild(ta);
        }
      });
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
  const [showUrl, setShowUrl] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [backendReachable, setBackendReachable] = useState<boolean | null>(null);


  // Saved values load from local storage after mount, so refill the boxes
  // whenever the dialog opens or the stored config changes.
  useEffect(() => {
    if (!open) return;
    setUrl(remote.supabaseUrl);
    setKey(remote.supabaseKey);
  }, [open, remote.supabaseUrl, remote.supabaseKey]);
  const [stepsHeight, setStepsHeight] = useState(360);
  const stepsFrameRef = useRef<HTMLIFrameElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // The setup-steps page reports its own height so the iframe never shows
  // a large awkward empty area below the content.
  useEffect(() => {
    if (!showSteps) return;
    const onMessage = (event: MessageEvent) => {
      if (
        event.source === stepsFrameRef.current?.contentWindow &&
        (event.data as { type?: string; height?: number } | null)?.type === "setup-doc-height" &&
        typeof event.data.height === "number" &&
        event.data.height > 0
      ) {
        // Fit the panel to its content, but never let the outer dialog grow
        // past its height cap — a real overflow scrolls inside the panel.
        const frame = stepsFrameRef.current;
        const dialog = frame?.closest('[role="dialog"]');
        let next = Math.ceil(event.data.height) + 4;
        if (frame && dialog) {
          const usedElsewhere = dialog.scrollHeight - frame.offsetHeight;
          const budget = Math.floor(window.innerHeight * 0.85) - usedElsewhere - 2;
          next = Math.min(next, Math.max(160, budget));
        }
        // Ignore sub-pixel noise from the resize loop — only move on a real change.
        setStepsHeight((current) => (Math.abs(next - current) < 4 ? current : next));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [showSteps]);

  const select = (value: RemoteTarget) =>
    onChangeRemote({ ...remote, target: value, supabaseUrl: url.trim(), supabaseKey: key.trim() });

  const saveCustom = () => {
    // Accept the plain project URL and also a full REST URL — the /rest/v1
    // suffix is removed automatically so either paste works.
    const trimmed = url
      .trim()
      .replace(/\/rest\/v1\/?$/i, "")
      .replace(/\/+$/, "");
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

  const stepsFrame = remote.target === "custom" ? (
    <iframe
      ref={stepsFrameRef}
      title="How to set up your own database"
      srcDoc={buildSetupDoc(
        CUSTOM_SETUP_SQL,
        typeof document !== "undefined" &&
          document.documentElement.classList.contains("dark"),
      )}
      style={{ height: stepsHeight }}
      className="w-full rounded-md border border-border bg-background"
    />
  ) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] w-[calc(100vw-2rem)] max-w-2xl gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-border px-5 py-5 pr-12 sm:px-6">
          <DialogTitle>Where your data is kept</DialogTitle>
          <DialogDescription className="max-w-xl leading-5">
            Your work always lives in this browser and keeps working offline. A backup
            destination is optional.
          </DialogDescription>
        </DialogHeader>

        <div className="scrollbar-subtle min-w-0 overflow-x-hidden overflow-y-auto px-5 py-5 sm:px-6">
        {showSteps && remote.target === "custom" ? (
          <div className="space-y-3">
            {stepsFrame}
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setShowSteps(false)}>
                <ArrowLeft className="mr-1.5 size-3.5" /> Back to settings
              </Button>
            </div>
          </div>
        ) : (
          <>
        <div className="grid gap-2 sm:grid-cols-3">
          {OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = remote.target === option.value;
            return (
              <Button
                key={option.value}
                type="button"
                variant="outline"
                onClick={() => select(option.value)}
                className={`h-auto min-w-0 items-start justify-start gap-3 whitespace-normal rounded-lg p-3 text-left ${
                  active ? "border-primary bg-primary/5 hover:bg-primary/10" : "hover:bg-muted/50"
                }`}
              >
                <span className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md ${active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
                    {option.label}
                    {active ? <Check className="size-3.5 shrink-0 text-primary" /> : null}
                  </span>
                  <span className="mt-1 block text-xs font-normal leading-4 text-muted-foreground">{option.hint}</span>
                </span>
              </Button>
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
              <div className="relative">
                <Input
                  id="db-url"
                  type={showUrl ? "text" : "password"}
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://yourproject.supabase.co"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowUrl((v) => !v)}
                  aria-label={showUrl ? "Hide project URL" : "Show project URL"}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition hover:text-foreground"
                >
                  {showUrl ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="db-key">Your project key</Label>
              <div className="relative">
                <Input
                  id="db-key"
                  type={showKey ? "text" : "password"}
                  value={key}
                  onChange={(event) => setKey(event.target.value)}
                  placeholder="publishable / anon key"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? "Hide project key" : "Show project key"}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground transition hover:text-foreground"
                >
                  {showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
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
            {showSteps ? stepsFrame : null}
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
        ) : null}

        <div className="rounded-lg bg-muted/60 p-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                <Server className="mr-1.5 inline size-3.5" />
                App backend · {backendInfo.label}
              </p>
              <p className="mt-0.5 break-all text-xs leading-4 text-muted-foreground">
                {backendInfo.url}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={pinging}
              onClick={() => {
                setPinging(true);
                void pingBackend()
                  .then((result) => {
                    setBackendReachable(result.ok);
                    if (result.ok) toast.success(`Connected to the ${backendInfo.label} backend.`);
                    else toast.error(result.error ?? "That backend isn't running.");
                  })
                  .finally(() => setPinging(false));
              }}
            >
              {pinging ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <RefreshCw className="mr-1.5 size-3.5" />
              )}
              <span className="hidden sm:inline">Test connection</span>
            </Button>
          </div>
          {backendReachable === false ? (
            <p className="mt-2 text-xs text-muted-foreground">
              Not running — the app keeps working from this browser.
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-border pt-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold">JSON file</p>
            <p className="text-xs text-muted-foreground">Keep a portable copy of this workspace.</p>
          </div>
          <div className="flex shrink-0 gap-2">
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
          </>
        )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
