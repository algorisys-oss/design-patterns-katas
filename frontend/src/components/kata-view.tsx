import * as React from "react";
import { Link } from "react-router-dom";
import { Check, Circle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Implementations } from "@/components/implementations";
import { cn, freqDots } from "@/lib/utils";
import { getAdjacent, loadBlocks, type Block, type Kata } from "@/lib/content";
import { categoryLabel } from "@/lib/categories";
import { Lessons, useLessonComplete } from "@/lib/lessons";
import { isEmbedded } from "@/lib/skillzengine-bridge";

export function KataView({ kata }: { kata: Kata }) {
  const dots = freqDots(kata.frequency);
  const isPrinciple = kata.kind === "principle";
  const isPlaybook = kata.kind === "playbook";
  const done = useLessonComplete(kata.id);
  // SkillzEngine has no "un-complete", so there a finished lesson stays finished.
  const locked = isEmbedded && done;
  const endRef = React.useRef<HTMLDivElement>(null);
  const autoMarked = React.useRef(false);

  // The body is an asset, not bundle. Header and nav render immediately from the
  // metadata index while this arrives.
  const [blocks, setBlocks] = React.useState<Block[] | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  React.useEffect(() => {
    let live = true;
    setBlocks(null);
    setLoadError(null);
    loadBlocks(kata.id)
      .then((b) => live && setBlocks(b))
      .catch((e: Error) => live && setLoadError(e.message));
    return () => {
      live = false;
    };
  }, [kata.id]);

  // Estimated reading time for this lesson (~200 wpm), floored/capped so it gates
  // auto-completion without ever being punitive.
  const minReadMs = React.useMemo(() => {
    const text = (blocks ?? [])
      .map((b: { kind: string; html?: string; intro_html?: string; langs?: { html: string }[] }) =>
        b.kind === "impl"
          ? (b.intro_html ?? "") + " " + (b.langs ?? []).map((l) => l.html).join(" ")
          : b.html ?? "",
      )
      .join(" ")
      .replace(/<[^>]+>/g, " ");
    const words = (text.match(/\S+/g) ?? []).length;
    return Math.min(45_000, Math.max(8_000, Math.round((words / 200) * 60_000)));
  }, [blocks]);

  // Auto-mark complete when the learner reaches the end of the lesson, but only after
  // they've spent the estimated reading time (counted while the tab is visible) and are
  // still at the end. Scrolling very fast to the bottom therefore does NOT complete it.
  // Only ever marks (never un-marks), and only once per visit, so a manual un-mark sticks.
  // Off inside SkillzEngine: there, completing counts towards a tracked path, so it takes
  // a deliberate click.
  React.useEffect(() => {
    autoMarked.current = false;
    const sentinel = endRef.current;
    // No body yet means nothing to have read, so the sentinel would otherwise be
    // visible immediately and complete the lesson for free.
    if (isEmbedded || !sentinel || !blocks) return;

    let activeMs = 0;
    let resumedAt: number | null = document.visibilityState === "visible" ? Date.now() : null;
    const elapsed = () => activeMs + (resumedAt != null ? Date.now() - resumedAt : 0);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        resumedAt = Date.now();
      } else if (resumedAt != null) {
        activeMs += Date.now() - resumedAt;
        resumedAt = null;
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    let timer: ReturnType<typeof setTimeout> | undefined;
    // Re-checks visible reading time each time it fires: mark once enough has accrued
    // while still at the end, otherwise defer the remainder.
    const schedule = () => {
      clearTimeout(timer);
      if (autoMarked.current) return;
      const remaining = minReadMs - elapsed();
      if (remaining <= 0) {
        autoMarked.current = true;
        Lessons.complete(kata.id);
      } else {
        timer = setTimeout(schedule, remaining);
      }
    };

    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) schedule();
      else clearTimeout(timer); // left the end before earning it, so cancel
    });
    io.observe(sentinel);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      clearTimeout(timer);
      io.disconnect();
    };
  }, [kata.id, minReadMs, blocks]);

  return (
    <article className="mx-auto max-w-[760px] px-6 pb-24 pt-8 md:px-10">
      <header className="border-b border-border pb-7">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge variant="category">{categoryLabel(kata.category)}</Badge>
          <Badge className="capitalize">{kata.difficulty}</Badge>
          {isPrinciple || isPlaybook ? (
            <span className="ml-1 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
              {isPlaybook ? "Playbook" : "Principle"}
            </span>
          ) : (
            <span className="ml-1 inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
              Frequency
              <span className="tracking-[1px]">
                <span style={{ color: "var(--primary)" }}>{"●".repeat(dots.on)}</span>
                <span style={{ color: "var(--border-strong)" }}>{"●".repeat(dots.off)}</span>
              </span>
              {kata.frequency}
            </span>
          )}
          <button
            type="button"
            onClick={() => Lessons.toggle(kata.id)}
            disabled={locked}
            aria-pressed={done}
            title={locked ? "Completed" : done ? "Marked complete. Click to undo" : "Mark this lesson complete"}
            className={cn(
              "ml-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors",
              done
                ? cn("border-transparent bg-primary text-primary-foreground", !locked && "hover:bg-primary/90")
                : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground",
            )}
          >
            {done ? <Check className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
            {done ? "Completed" : "Mark complete"}
          </button>
        </div>
        <h1 className="font-serif text-[44px] font-semibold leading-[1.05] tracking-[-0.015em] text-balance">
          {kata.title}
        </h1>
        <p className="mt-2.5 max-w-[68ch] text-[19px] leading-[1.5] text-muted-foreground">{kata.intent}</p>
        {(kata.also_known_as.length > 0 || kata.gof) && (
          <div className="mt-3.5 font-mono text-[12px] text-faint">
            {kata.also_known_as.length > 0 && <>Also known as: {kata.also_known_as.join(", ")}</>}
            {kata.also_known_as.length > 0 && kata.gof && " · "}
            {kata.gof && "GoF"}
          </div>
        )}
      </header>

      {loadError && (
        <p className="mt-11 max-w-[68ch] text-[15px] text-muted-foreground">
          This lesson's body didn't load ({loadError}).{" "}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="text-primary underline underline-offset-2"
          >
            Retry
          </button>
        </p>
      )}

      {!blocks && !loadError && (
        <div className="mt-11 max-w-[68ch] space-y-3" aria-busy="true" aria-label="Loading lesson">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-4 animate-pulse rounded bg-[color-mix(in_srgb,var(--foreground)_9%,transparent)]"
              style={{ width: `${[100, 92, 97, 64, 88][i]}%` }}
            />
          ))}
        </div>
      )}

      {(blocks ?? []).map((block) => (
        <section key={block.id} className="max-w-[68ch]">
          <h2 className="mt-11 flex items-center gap-3 pt-2 text-[14px] font-bold uppercase tracking-[0.02em] text-foreground">
            <span className="h-0.5 w-[22px] flex-none" style={{ background: "var(--primary)" }} aria-hidden />
            {block.title}
          </h2>
          {block.kind === "impl" ? (
            <Implementations block={block} />
          ) : (
            <div className="prose-kata mt-1" dangerouslySetInnerHTML={{ __html: block.html }} />
          )}
        </section>
      ))}

      {/* Tags filter the sidebar, which SkillzEngine replaces. */}
      {!isEmbedded && kata.tags.length > 0 && (
        <div className="mt-14 flex flex-wrap gap-2 border-t border-border pt-6">
          {kata.tags.map((t) => (
            <Link key={t} to={`?tag=${encodeURIComponent(t)}`} aria-label={`Filter by ${t}`}>
              <Badge
                variant="outline"
                className="cursor-pointer transition-colors hover:border-primary/50 hover:bg-primary/10 hover:text-foreground"
              >
                #{t}
              </Badge>
            </Link>
          ))}
        </div>
      )}

      <div ref={endRef} aria-hidden className="h-px" />

      <div className="mt-10 flex justify-center">
        <button
          type="button"
          onClick={() => Lessons.toggle(kata.id)}
          disabled={locked}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-[14px] font-semibold transition-colors",
            done
              ? cn("border-primary/40 bg-primary/10 text-foreground", !locked && "hover:bg-primary/15")
              : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground",
          )}
        >
          {done ? <Check className="h-4 w-4 text-primary" /> : <Circle className="h-4 w-4" />}
          {done ? "Lesson completed" : "Mark this lesson complete"}
        </button>
      </div>

      {!isEmbedded && <PrevNext id={kata.id} />}
    </article>
  );
}

function PrevNext({ id }: { id: string }) {
  const { prev, next } = getAdjacent(id);
  if (!prev && !next) return null;
  return (
    <nav className="mt-12 grid grid-cols-2 gap-3 border-t border-border pt-6" aria-label="Pattern navigation">
      {prev ? (
        <Link
          to={`/kata/${prev.id}`}
          className="flex flex-col rounded-lg border border-border px-4 py-3 transition-colors hover:border-primary/40 hover:bg-primary/5"
        >
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">← Previous</span>
          <span className="mt-1 text-[15px] font-semibold text-foreground">{prev.title}</span>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link
          to={`/kata/${next.id}`}
          className="flex flex-col items-end rounded-lg border border-border px-4 py-3 text-right transition-colors hover:border-primary/40 hover:bg-primary/5"
        >
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-faint">Next →</span>
          <span className="mt-1 text-[15px] font-semibold text-foreground">{next.title}</span>
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
