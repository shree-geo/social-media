import { type RefObject, useEffect, useState, useSyncExternalStore } from "react";

import { createSaleClock } from "./sale-clock";

/** Joins the clock to the page: is `section` on screen, and does the person want less motion? */
export function useSaleStory(section: RefObject<HTMLElement | null>) {
  const [clock] = useState(createSaleClock);
  const state = useSyncExternalStore(clock.subscribe, clock.get, clock.get);

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onCalm = () => clock.calm(calm.matches);
    if (calm.matches) onCalm();
    calm.addEventListener("change", onCalm);
    const watcher = new IntersectionObserver((entries) => clock.see(entries[entries.length - 1].isIntersecting), { threshold: 0.2 });
    if (section.current) watcher.observe(section.current);
    return () => {
      calm.removeEventListener("change", onCalm);
      watcher.disconnect();
      clock.see(false);
      clock.stop();
    };
  }, [clock, section]);

  return { ...state, move: clock.move, toggle: clock.toggle };
}
