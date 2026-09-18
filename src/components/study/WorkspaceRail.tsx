import { useEffect, useState } from "react";
import { BookOpenText, FileText, Link2, NotebookPen, Youtube } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const destinations = [
  { id: "source", href: "#source", label: "Video source", icon: Link2 },
  { id: "study-plan", href: "#study-plan", label: "Study plan", icon: BookOpenText },
  { id: "transcript", href: "#transcript", label: "Transcript", icon: FileText },
  { id: "notes", href: "#notes", label: "Study notes", icon: NotebookPen },
];

function useActiveSection(): [string, (id: string) => void] {
  const [activeId, setActiveId] = useState<string>("source");

  useEffect(() => {
    const sections = destinations
      .map(({ id }) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;

    // Highlight the last section whose top has reached the upper 40% of the
    // viewport; before the first one is reached, highlight the first section.
    const pickActive = () => {
      const markerLine = window.innerHeight * 0.4;
      let current: string = sections[0]?.id ?? "source";
      let currentTop = Number.NEGATIVE_INFINITY;
      for (const el of sections) {
        const top = el.getBoundingClientRect().top;
        // Advance only when this section starts clearly below the current one,
        // so sections sharing a row keep the earlier icon highlighted.
        if (top <= markerLine && top > currentTop + 8) {
          current = el.id;
          currentTop = top;
        }
      }
      setActiveId(current);
    };

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        pickActive();
        ticking = false;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    pickActive();

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return [activeId, setActiveId];
}

export function WorkspaceRail() {
  const [activeId, setActiveId] = useActiveSection();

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
          {destinations.map(({ id, href, label, icon: Icon }) => (
            <Tooltip key={href}>
              <TooltipTrigger asChild>
                <a
                  href={href}
                  aria-label={label}
                  aria-current={activeId === id ? "true" : undefined}
                  onClick={() => setActiveId(id)}
                  className={activeId === id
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
