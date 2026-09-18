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
  const [activeId, setActiveId] = useState<string>(destinations[0].id);

  useEffect(() => {
    const sections = destinations
      .map(({ id }) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (sections.length === 0) return;

    const visible = new Map<string, number>();

    const pickActive = () => {
      let best: string | null = null;
      let bestTop = Number.POSITIVE_INFINITY;
      for (const [id] of visible) {
        const el = document.getElementById(id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top;
        if (top < bestTop) {
          bestTop = top;
          best = id;
        }
      }
      if (best) {
        setActiveId(best);
        return;
      }
      // Nothing in view: pick the closest section relative to the viewport.
      let closest: string | null = null;
      let closestDist = Number.POSITIVE_INFINITY;
      for (const el of sections) {
        const dist = Math.abs(el.getBoundingClientRect().top);
        if (dist < closestDist) {
          closestDist = dist;
          closest = el.id;
        }
      }
      if (closest) setActiveId(closest);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            visible.set(entry.target.id, entry.intersectionRatio);
          } else {
            visible.delete(entry.target.id);
          }
        }
        pickActive();
      },
      { rootMargin: "-15% 0px -55% 0px", threshold: [0, 0.1, 0.5] },
    );

    sections.forEach((el) => observer.observe(el));
    pickActive();

    return () => observer.disconnect();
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
