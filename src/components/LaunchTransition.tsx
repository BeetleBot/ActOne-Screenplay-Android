import { useEffect } from "react";

export function LaunchTransition() {
  useEffect(() => {
    const splash = document.getElementById("launch-splash");
    if (!splash) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let dismissTimer: number;
    let removeTimer: number;
    const frame = window.requestAnimationFrame(() => {
      splash.classList.add("launch-splash--play");
      dismissTimer = window.setTimeout(() => {
        splash.classList.add("launch-splash--done");
        removeTimer = window.setTimeout(() => splash.remove(), reducedMotion ? 0 : 240);
      }, reducedMotion ? 0 : 680);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(dismissTimer);
      window.clearTimeout(removeTimer);
      splash.classList.remove("launch-splash--play");
    };
  }, []);
  return null;
}
