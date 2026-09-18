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
  theme: Theme;
  onToggleTheme: () => void;
}

export function AppHeader({
  onLoadDemo,
  onOpenKey,
  hasKey,
  theme,
  onToggleTheme,
}: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-border/70 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-3 px-4 py-3 sm:grid-cols-[minmax(220px,1fr)_minmax(0,510px)] sm:items-center md:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground lg:hidden">
            <Youtube className="size-6" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <h1 className="whitespace-nowrap text-lg font-semibold">YT Study-Buddy</h1>
              <Badge className="hidden border border-primary/20 bg-primary/10 text-primary hover:bg-primary/10 sm:inline-flex">
                Study Companion
              </Badge>
            </div>
            <p className="truncate text-xs text-muted-foreground">
              YouTube lecture transcript extraction and AI study notes
            </p>
            <Badge className="mt-1 inline-flex border border-primary/20 bg-primary/10 text-primary hover:bg-primary/10 sm:hidden">
              Study Companion
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Badge className="border border-primary/20 bg-primary/10 text-primary hover:bg-primary/10">
            Study Companion
          </Badge>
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
          <Badge variant="outline" className="hidden gap-1.5 border-border py-1.5 text-muted-foreground sm:flex">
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
                  hasKey
                     ? "size-2 rounded-full bg-primary"
                     : "size-2 rounded-full bg-primary/60"
                }
              />
              {hasKey ? "Gemini Key Connected" : "Built-in AI"}
            </span>
          </Button>
        </div>
      </div>
    </header>
  );
}
