import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface GeminiKeyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  geminiKey: string | null;
  preferMock: boolean;
  onSave: (key: string | null, preferMock: boolean) => void;
}

function maskKey(key: string) {
  if (key.length <= 8) return "••••••••";
  return `${key.slice(0, 4)}••••••••${key.slice(-4)}`;
}

export function GeminiKeyDialog({
  open,
  onOpenChange,
  geminiKey,
  preferMock,
  onSave,
}: GeminiKeyDialogProps) {
  const [value, setValue] = useState("");
  const [mock, setMock] = useState(preferMock);

  useEffect(() => {
    if (open) {
      setValue("");
      setMock(preferMock);
    }
  }, [open, preferMock]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>AI settings</DialogTitle>
          <DialogDescription>
            Your key is stored only in this browser and is never included in exports.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="gemini-key">Your Gemini API key (optional)</Label>
            <Input
              id="gemini-key"
              type="password"
              autoComplete="off"
              placeholder={geminiKey ? maskKey(geminiKey) : "AIza..."}
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {geminiKey
                ? `Currently saved: ${maskKey(geminiKey)}. Leave blank to keep it.`
                : "Leave blank to use the built-in AI instead."}
            </p>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <Label htmlFor="mock-mode">Mock AI (offline demo)</Label>
              <p className="text-xs text-muted-foreground">
                Deterministic notes generated in your browser, for demos and tests.
              </p>
            </div>
            <Switch id="mock-mode" checked={mock} onCheckedChange={setMock} />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            variant="ghost"
            onClick={() => {
              onSave(null, mock);
              onOpenChange(false);
            }}
          >
            Remove saved key
          </Button>
          <Button
            onClick={() => {
              onSave(value.trim() ? value.trim() : geminiKey, mock);
              onOpenChange(false);
            }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
