import { useState } from "react";
import { Loader2, LogIn, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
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

interface AuthDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AuthDialog({ open, onOpenChange }: AuthDialogProps) {
  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const reset = () => {
    setError(null);
    setInfo(null);
  };

  const submit = async () => {
    reset();
    setBusy(true);
    try {
      if (tab === "signup") {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (signUpError) throw signUpError;
        setInfo("Account created. Check your inbox for a confirmation link, then sign in here.");
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        onOpenChange(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{tab === "signin" ? "Sign in" : "Create account"}</DialogTitle>
          <DialogDescription>
            {tab === "signin"
              ? "Sign in to sync your courses, transcripts, and notes to your account."
              : "Create an account to keep your study workspace on every device."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex rounded-md border border-border bg-muted/40 p-1" aria-label="Auth mode">
          <Button
            type="button"
            size="sm"
            variant={tab === "signin" ? "secondary" : "ghost"}
            className="flex-1"
            aria-pressed={tab === "signin"}
            onClick={() => {
              setTab("signin");
              reset();
            }}
          >
            Sign in
          </Button>
          <Button
            type="button"
            size="sm"
            variant={tab === "signup" ? "secondary" : "ghost"}
            className="flex-1"
            aria-pressed={tab === "signup"}
            onClick={() => {
              setTab("signup");
              reset();
            }}
          >
            Create account
          </Button>
        </div>

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) void submit();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="auth-email">Email</Label>
            <Input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="auth-password">Password</Label>
            <Input
              id="auth-password"
              type="password"
              autoComplete={tab === "signup" ? "new-password" : "current-password"}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
            />
          </div>

          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          {info ? (
            <p className="flex items-start gap-2 text-sm text-primary">
              <Mail className="mt-0.5 size-4 shrink-0" />
              {info}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
              {tab === "signin" ? "Sign in" : "Create account"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
