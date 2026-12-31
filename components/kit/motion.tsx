"use client";

import { flushSync } from "react-dom";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

// Movement for the whole Portal (DESIGN.md §10). Everything here does nothing under Reduce Motion,
// and the end state is always the plain render, so a skipped animation never hides anything.

/** --spring from globals.css, for the Web Animations API, which can't read custom properties. */
const SPRING_POINTS = [
  0, 0.0503, 0.1665, 0.3098, 0.4554, 0.5889, 0.7032, 0.796, 0.868, 0.9213, 0.9591, 0.9846, 1.0005, 1.0096, 1.014, 1.0152,
  1.0145, 1.0127, 1.0105, 1.0083, 1.0063, 1.0046, 1.0031, 1.002, 1.0012, 1.0006, 1.0002, 1, 1
];
export const SPRING = `linear(${SPRING_POINTS.join(", ")})`;
export const SPRING_MS = 420;
/** --dur-fold: closing and leaving take half as long as arriving. */
export const FOLD_MS = 200;

export function canAnimate(): boolean {
  return (
    typeof Element !== "undefined" &&
    typeof Element.prototype.animate === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// useLayoutEffect warns while server rendering; the server has nothing to move.
const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The highlight's slide: starts and stops from rest and never passes its target. */
const GLIDE_POINTS = [0, 0.0446, 0.1443, 0.2642, 0.3833, 0.4909, 0.5828, 0.6586, 0.7197, 0.7681, 0.8059, 0.8705, 0.9182, 0.9497, 0.9694, 0.9826, 0.992, 0.9975, 1];
const GLIDE = `linear(${GLIDE_POINTS.join(", ")})`;
const GLIDE_MS = 280;

/** How far along the slide is, `ms` after it started. */
function glideAt(ms: number) {
  const at = Math.min(1, Math.max(0, ms / GLIDE_MS)) * (GLIDE_POINTS.length - 1);
  const index = Math.min(GLIDE_POINTS.length - 2, Math.floor(at));
  return GLIDE_POINTS[index] + (GLIDE_POINTS[index + 1] - GLIDE_POINTS[index]) * (at - index);
}

type Box = { x: number; y: number; width: number; height: number };

/** An item's box inside its strip, so scrolling the page or the strip never reads as movement. */
function boxIn(strip: HTMLElement, item: HTMLElement): Box {
  return { x: item.offsetLeft - strip.clientLeft, y: item.offsetTop - strip.clientTop, width: item.offsetWidth, height: item.offsetHeight };
}

/**
 * One highlight that travels: the `[data-on]` child's `::before` starts where the last one is on
 * screen right now, so a quick second click carries on instead of jumping back. Put the ref and
 * the `glide` class on the row, and `data-on` on the current child. For switches inside a page;
 * navigation uses the `settle` class instead (no hook), which changes shade in place.
 */
export function useGlide<T extends HTMLElement>(shared?: RefObject<T | null>): RefObject<T | null> {
  const own = useRef<T>(null);
  const ref = shared ?? own;
  const last = useRef<{ el: HTMLElement; from: Box; to: Box; start: number } | null>(null);
  // Every render: which child is on is only known from the DOM, and one query is cheap.
  useBrowserLayoutEffect(() => {
    const strip = ref.current;
    const on = strip?.querySelector<HTMLElement>(":scope > [data-on]") ?? null;
    const before = last.current;
    if (!strip || !on) {
      last.current = null;
      return;
    }
    if (before?.el === on) return;
    const to = boxIn(strip, on);
    last.current = { el: on, from: to, to, start: 0 };
    if (!before || !to.width || !before.to.width || !canAnimate()) return;
    const now = performance.now();
    const travelled = before.start ? glideAt(now - before.start) : 1;
    const mix = (a: number, b: number) => a + (b - a) * travelled;
    const from = {
      x: mix(before.from.x, before.to.x),
      y: mix(before.from.y, before.to.y),
      width: mix(before.from.width, before.to.width),
      height: mix(before.from.height, before.to.height)
    };
    last.current = { el: on, from, to, start: now };
    on.animate(
      [
        { translate: `${from.x - to.x}px ${from.y - to.y}px`, width: `${from.width}px`, height: `${from.height}px` },
        { translate: "0px 0px", width: `${to.width}px`, height: `${to.height}px` }
      ],
      { duration: GLIDE_MS, easing: GLIDE, pseudoElement: "::before" }
    );
  });
  return ref;
}

/** Brings a container's children in one after another, once per `key`, for the first 12. */
export function useCascade<T extends HTMLElement>(key: unknown): RefObject<T | null> {
  const ref = useRef<T>(null);
  useBrowserLayoutEffect(() => {
    if (!ref.current || !canAnimate()) return;
    [...ref.current.children].slice(0, 12).forEach((el, index) =>
      el.animate(
        [{ opacity: 0, translate: "0 10px" }, { opacity: 1, offset: 0.35 }, { opacity: 1, translate: "0 0" }],
        { duration: SPRING_MS, delay: index * 10, easing: SPRING, fill: "backwards" }
      )
    );
  }, [key]);
  return ref;
}

/**
 * Unfolds and folds its children. They stay mounted (forms and lists keep their state) and are
 * out of reach while closed.
 */
export function Reveal({
  open,
  id,
  className,
  children
}: {
  open: boolean;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  // Overflow is clipped only while it moves, so focus rings and menus inside aren't cut off.
  const [settled, setSettled] = useState(open);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(open), open ? SPRING_MS + 40 : 0);
    return () => clearTimeout(timer);
  }, [open]);
  return (
    <div id={id} className="reveal" data-open={open ? "" : undefined} data-settled={settled && open ? "" : undefined} inert={!open} aria-hidden={!open}>
      {/* Two boxes: padding on the clipped one would keep a sliver open. */}
      <div className="min-w-0">
        <div className={className}>{children}</div>
      </div>
    </div>
  );
}

/**
 * The value, or the last one for a moment after it goes, so a dialog or a folding section keeps
 * its words while it closes. Pass a primitive or an object kept in state: a new object on every
 * render would never settle.
 */
export function useLingering<T>(value: T | null): T | null {
  const [last, setLast] = useState(value);
  if (value !== null && value !== last) setLast(value);
  useEffect(() => {
    if (value !== null) return;
    const timer = setTimeout(() => setLast(null), SPRING_MS + 80);
    return () => clearTimeout(timer);
  }, [value]);
  return value ?? last;
}

/** Unfolds while there is a value and folds away with the last one still showing. */
export function RevealValue<T>({
  value,
  id,
  className,
  children
}: {
  value: T | null | undefined | false;
  id?: string;
  className?: string;
  children: (value: T) => ReactNode;
}) {
  const current = value === undefined || value === false ? null : value;
  const shown = useLingering<T>(current);
  return (
    <Reveal open={current !== null} id={id} className={className}>
      {shown === null ? null : children(shown)}
    </Reveal>
  );
}

/**
 * Reveal for content that should only exist while it is open (an editor that takes focus, an
 * error): it mounts on opening, and folds away with what it last showed before it unmounts.
 */
export function Unfold({ open, id, className, children }: { open: boolean; id?: string; className?: string; children: ReactNode }) {
  const [shown, setShown] = useState<ReactNode>(open ? children : null);
  // A new key each time it opens: reopened mid-fold, an editor still starts fresh and takes focus.
  const [turn, setTurn] = useState({ open, count: 0 });
  if (turn.open !== open) setTurn({ open, count: turn.count + (open ? 1 : 0) });
  if (open && shown !== children) {
    setShown(children);
  }
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setShown(null), SPRING_MS);
    return () => clearTimeout(timer);
  }, [open]);
  return (
    <Reveal open={open} id={id} className={className}>
      <Fragment key={turn.count}>{open ? children : shown}</Fragment>
    </Reveal>
  );
}

/** Fades an element out, and folds its height unless it sits in a grid, before it is removed. */
export async function leave(element: HTMLElement | null | undefined, { fold = true }: { fold?: boolean } = {}) {
  if (!element || !canAnimate()) return;
  if (fold) element.style.overflow = "hidden";
  const { height, paddingTop, paddingBottom, marginTop } = getComputedStyle(element);
  const from = { opacity: 1, ...(fold ? { height, minHeight: "0px", paddingTop, paddingBottom, marginTop } : { scale: "1" }) };
  const to = {
    opacity: 0,
    ...(fold ? { height: "0px", minHeight: "0px", paddingTop: "0px", paddingBottom: "0px", marginTop: "0px" } : { scale: "0.97" })
  };
  const animation = element.animate([from, to], {
    duration: fold ? FOLD_MS : 160,
    easing: fold ? "ease-out" : "cubic-bezier(0.4, 0, 1, 1)",
    fill: "forwards"
  });
  await animation.finished.catch(() => undefined);
}

const slides = new WeakMap<Element, Animation>();

/**
 * Applies `change` now, and slides whatever it moved from its old place to its new one. The first
 * measurement includes a move that is still running, so an interrupted one carries on from there.
 */
export function slideRest(selector: string, change: () => void) {
  if (!canAnimate()) {
    change();
    return;
  }
  const items = [...document.querySelectorAll<HTMLElement>(selector)];
  const before = new Map(items.map((item) => [item, item.getBoundingClientRect()]));
  flushSync(change);
  // Stop a slide that is still running, so the new place is read without it.
  items.forEach((item) => slides.get(item)?.cancel());
  const moves = items.flatMap((item) => {
    const from = before.get(item);
    if (!from || !item.isConnected) return [];
    const to = item.getBoundingClientRect();
    const x = from.left - to.left;
    const y = from.top - to.top;
    return Math.abs(x) < 1 && Math.abs(y) < 1 ? [] : [{ item, x, y }];
  });
  for (const { item, x, y } of moves) {
    slides.set(item, item.animate([{ translate: `${x}px ${y}px` }, { translate: "0px 0px" }], { duration: SPRING_MS, easing: SPRING }));
  }
}
