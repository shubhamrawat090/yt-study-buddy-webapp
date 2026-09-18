import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  onSave: (key: string | null) => void;
}

function maskKey(key: string) {
  if (key.length <= 8) return "••••••••";
  return `${key.slice(0, 4)}••••••••${key.slice(-4)}`;
}

export function GeminiKeyDialog({
  open,
  onOpenChange,
  geminiKey,
  onSave,
}: GeminiKeyDialogProps) {
  const [value, setValue] = useState("");

  useEffect(() => {
    if (open) setValue("");
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>AI settings</DialogTitle>
          <DialogDescription>
            Your key is stored only in this browser and is never included in exports.
          </DialogDescription>
        </DialogHeader>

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

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            variant="ghost"
            onClick={() => {
              onSave(null);
              onOpenChange(false);
            }}
          >
            Remove saved key
          </Button>
          <Button
            onClick={() => {
              onSave(value.trim() ? value.trim() : geminiKey);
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
