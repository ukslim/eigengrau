// GoatCounter events: no cookies, no personal data. Page views come from the count.js tag, which vite.config.ts adds
// to production builds only and which ignores localhost, so in development these calls do nothing.
declare global { interface Window { goatcounter?: { count?: (o: { path: string; title: string; event: boolean }) => void } } }

const fired = new Set<string>();
/** Count something once per page load, e.g. countOnce('started', '...') as /eigengrau/started. */
export function countOnce(name: string, title: string) {
  const count = window.goatcounter?.count; if (!count || fired.has(name)) return;
  fired.add(name); count({ path: `/eigengrau/${name}`, title: `EIGENGRAU: ${title}`, event: true });
}

/** An endless demo has no end to reach, so count the minutes it was on screen. */
export function countMinutes() {
  let min = 0; const id = setInterval(() => { if (document.hidden) return; min++; if ([1, 5, 15].includes(min)) countOnce(`watched-${min}-min`, `watched ${min} min`); if (min >= 15) clearInterval(id); }, 60_000);
}

let last = -1;
/** Report the film's playhead. Seeking past a mark does not count, only playing through it. */
export function countProgress(t: number, dur: number) {
  const was = last; last = t; if (was < 0 || t <= was || t - was > 1.5) return;
  for (const m of [20, 40, 60, 80, 100]) { const at = m === 100 ? dur - 0.6 : (dur * m) / 100; if (was < at && t >= at) countOnce(`making-of/progress-${m}`, `making-of ${m}%`); }
}
