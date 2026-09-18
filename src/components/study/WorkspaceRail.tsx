import { BookOpenText, FileText, Link2, NotebookPen, Youtube } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const destinations = [
  { href: "#source", label: "Video source", icon: Link2 },
  { href: "#study-plan", label: "Study plan", icon: BookOpenText },
  { href: "#transcript", label: "Transcript", icon: FileText },
  { href: "#notes", label: "Study notes", icon: NotebookPen },
];

export function WorkspaceRail() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-20 flex-col items-center border-r border-border/70 bg-background/90 py-5 backdrop-blur-xl lg:flex">
      <a
        href="#source"
        aria-label="YT Study-Buddy home"
        className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm shadow-primary/20"
      >
        <Youtube className="size-5" />
      </a>
      <TooltipProvider delayDuration={250}>
        <nav className="mt-12 flex flex-1 flex-col gap-3" aria-label="Workspace sections">
          {destinations.map(({ href, label, icon: Icon }, index) => (
            <Tooltip key={href}>
              <TooltipTrigger asChild>
                <a
                  href={href}
                  aria-label={label}
                  className={index === 0
                    ? "flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors hover:bg-primary/15"
                    : "flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"}
                >
                  <Icon className="size-5" />
                </a>
              </TooltipTrigger>
              <TooltipContent side="right">{label}</TooltipContent>
            </Tooltip>
          ))}
        </nav>
      </TooltipProvider>
      <span className="flex size-9 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-xs font-bold text-primary">
        SB
      </span>
    </aside>
  );
}
