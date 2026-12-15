"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { RailArrow } from "@/components/ui/RailArrow";

export default function HomeOfferRail({ children }: { children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  function measure() {
    const el = list.current;
    if (!el) return;
    const start = el.scrollLeft <= 1;
    const end = el.scrollLeft >= el.scrollWidth - el.clientWidth - 1;
    setEdges((old) => old.start === start && old.end === end ? old : { start, end });
  }

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, []);

  function step(direction: -1 | 1) {
    const el = list.current;
    const first = el?.children[0];
    const second = el?.children[1];
    if (!el || !first || !second) return;
    const distance = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * distance, behavior: reduce ? "instant" : "smooth" });
  }

  const scrollable = !(edges.start && edges.end);
  return (
    <div className="home-offers__rail">
      {scrollable && <RailArrow dir="prev" label="Предыдущие акции" disabled={edges.start} onClick={() => step(-1)} />}
      <ul className="home-offers__track" ref={list} tabIndex={0} aria-label="Действующие акции"
        data-more-before={!edges.start} data-more-after={!edges.end}
        onScroll={measure} onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            step(event.key === "ArrowLeft" ? -1 : 1);
          }
        }}>
        {children}
      </ul>
      {scrollable && <RailArrow dir="next" label="Следующие акции" disabled={edges.end} onClick={() => step(1)} />}
    </div>
  );
}
