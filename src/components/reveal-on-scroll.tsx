"use client";

import { useEffect, useRef, useState } from "react";

/** Wraps children in a div that fades + slides up when it enters the viewport.
 *  Driven by CSS `[data-reveal]` rules in globals.css. Respects
 *  prefers-reduced-motion (handled in CSS). */
export function RevealOnScroll({
  children,
  threshold = 0.15,
  className = "",
}: {
  children: React.ReactNode;
  threshold?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setVisible(true);
            io.unobserve(e.target);
          }
        }
      },
      { threshold, rootMargin: "0px 0px -10% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  return (
    <div ref={ref} data-reveal={visible ? "visible" : ""} className={className}>
      {children}
    </div>
  );
}
