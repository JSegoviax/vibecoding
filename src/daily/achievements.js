// Badges for every game on the site. A game hands over its list; each badge has
// a `value` that reads saved totals, and a `goal`. Reaching the goal earns it for good.
export const SITE_BADGES = [
  { id: 'site.first', name: 'Pull up a chair', text: 'Play your first daily game.', goal: 1, value: (c) => c.streak.days },
  { id: 'site.run3', name: 'Three in a row', text: 'Reach a 3-day streak.', goal: 3, value: (c) => c.streak.longest },
  { id: 'site.run7', name: 'A full week', text: 'Reach a 7-day streak.', goal: 7, value: (c) => c.streak.longest },
  { id: 'site.run30', name: 'House regular', text: 'Reach a 30-day streak.', goal: 30, value: (c) => c.streak.longest },
  { id: 'site.days50', name: 'Fifty evenings', text: 'Play on 50 days, in any order.', goal: 50, value: (c) => c.streak.days },
  { id: 'site.back', name: 'Welcome back', text: 'Return after a week or more away.', goal: 1, value: (c) => c.site.returns || 0 },
];
export function progress(defs, context, earned) {
  return defs.map((d) => {
    const now = Math.max(0, Math.min(d.goal, d.value(context) || 0));
    return { ...d, now, earned: earned[d.id] || null, done: !!earned[d.id] || now >= d.goal };
  });
}
export function award(defs, context, earned, day) {
  const fresh = progress(defs, context, earned).filter((b) => b.done && !b.earned);
  const next = { ...earned };
  for (const b of fresh) next[b.id] = day;
  return { earned: next, fresh };
}
