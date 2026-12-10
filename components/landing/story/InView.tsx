"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Sets data-in="1" on its element the first time it scrolls into view, so CSS can play
 * an entrance once. With reduced motion it is set straight away.
 */
export function InView({
  as: Tag = "div",
  className,
  children,
  threshold = 0.25,
}: {
  as?: "div" | "section" | "ul" | "ol";
  className?: string;
  children: ReactNode;
  threshold?: number;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = window.setTimeout(() => setSeen(true), 0);
      return () => window.clearTimeout(t);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  return (
    <Tag
      ref={ref as never}
      className={className}
      data-in={seen ? "1" : "0"}
    >
      {children}
    </Tag>
  );
}
