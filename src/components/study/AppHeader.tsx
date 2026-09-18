import { HardDrive, KeyRound, Moon, Sparkles, Sun, Youtube } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Theme } from "@/hooks/use-theme";

interface AppHeaderProps {
  onLoadDemo: () => void;
  onOpenKey: () => void;
  hasKey: boolean;
  mockMode: boolean;
  theme: Theme;
  onToggleTheme: () => void;
}

export function AppHeader({
  onLoadDemo,
  onOpenKey,
  hasKey,
  mockMode,
  theme,
  onToggleTheme,
}: AppHeaderProps) {
  return (
    <header className="border-b border-border bg-card/50">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Youtube className="size-6" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight">YT Study-Buddy</h1>
              <Badge className="bg-primary/15 text-primary hover:bg-primary/15">
                Study Companion
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              YouTube lecture transcript extraction and AI study notes
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={onToggleTheme}
                  aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
                >
                  {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                Switch to {theme === "dark" ? "light" : "dark"} mode
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <Badge variant="outline" className="gap-1.5 border-border py-1.5 text-muted-foreground">
            <HardDrive className="size-3.5" />
            Local Storage Mode
          </Badge>
          <Button variant="secondary" size="sm" onClick={onLoadDemo}>
            <Sparkles className="size-4" />
            Load Demo Course
          </Button>
          <Button variant="secondary" size="sm" onClick={onOpenKey}>
            <KeyRound className="size-4" />
            <span className="flex items-center gap-1.5">
              <span
                className={
                  mockMode
                    ? "size-2 rounded-full bg-warning"
                    : hasKey
                      ? "size-2 rounded-full bg-success"
                      : "size-2 rounded-full bg-info"
                }
              />
              {mockMode ? "Mock AI" : hasKey ? "Gemini Key Connected" : "Built-in AI"}
            </span>
          </Button>
        </div>
      </div>
    </header>
  );
}
