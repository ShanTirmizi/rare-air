// Roll Call's daily: everyone backs one country to win the same roll. Anonymous,
// one pick per player per day, and the first pick is the one that counts.
import { mutation, query } from './_generated/server';
import { v } from 'convex/values';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z]{2}$/;

/** Back a country for today's roll. `right` says whether it won (the result is the same for everyone). */
export const pick = mutation({
  args: { day: v.string(), player: v.string(), pick: v.string(), right: v.boolean() },
  handler: async (ctx, a) => {
    if (!DAY.test(a.day) || !ID.test(a.pick) || a.player.length === 0 || a.player.length > 64) return;
    const seen = await ctx.db.query('rollPicks').withIndex('by_day_player', q => q.eq('day', a.day).eq('player', a.player)).first();
    if (!seen) await ctx.db.insert('rollPicks', a);
  },
});

/** How many players backed each country today, and how many called it. */
export const stats = query({
  args: { day: v.string() },
  handler: async (ctx, { day }) => {
    const rows = await ctx.db.query('rollPicks').withIndex('by_day', q => q.eq('day', day)).collect();
    const picks: Record<string, number> = {};
    let right = 0;
    for (const r of rows) {
      picks[r.pick] = (picks[r.pick] ?? 0) + 1;
      if (r.right) right++;
    }
    return { total: rows.length, right, picks };
  },
});
