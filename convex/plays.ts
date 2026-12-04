// What the game sends and reads. Everything is small, anonymous and idempotent:
// a player's first answer to a prompt is the one that counts, and a player has one
// daily score per day.
import { mutation, query } from './_generated/server';
import { v } from 'convex/values';

const short = (s: string, max: number) => s.length > 0 && s.length <= max;

/** Record an answer (null = skipped, out of time, or wrong). */
export const answer = mutation({
  args: { promptId: v.string(), key: v.union(v.string(), v.null()), player: v.string(), mode: v.string(), day: v.optional(v.string()) },
  handler: async (ctx, a) => {
    if (!short(a.promptId, 120) || !short(a.player, 64) || !short(a.mode, 16) || (a.key !== null && !short(a.key, 120))) return;
    const seen = await ctx.db.query('answers').withIndex('by_prompt_player', q => q.eq('promptId', a.promptId).eq('player', a.player)).first();
    if (seen) return; // only a player's first go at a prompt counts
    await ctx.db.insert('answers', a);
    if (a.key === null) return;
    const row = await ctx.db.query('counts').withIndex('by_prompt_key', q => q.eq('promptId', a.promptId).eq('key', a.key!)).unique();
    if (row) await ctx.db.patch(row._id, { n: row.n + 1 });
    else await ctx.db.insert('counts', { promptId: a.promptId, key: a.key, n: 1 });
  },
});

/** How many players gave each answer to a prompt. */
export const stats = query({
  args: { promptId: v.string() },
  handler: async (ctx, { promptId }) => {
    const rows = await ctx.db.query('counts').withIndex('by_prompt', q => q.eq('promptId', promptId)).collect();
    return Object.fromEntries(rows.map(r => [r.key, r.n])) as Record<string, number>;
  },
});

/** Save today's climb (the first one only). */
export const finishDaily = mutation({
  args: { day: v.string(), player: v.string(), score: v.number() },
  handler: async (ctx, a) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(a.day) || !short(a.player, 64) || !Number.isFinite(a.score) || a.score < 0 || a.score > 2000) return;
    const seen = await ctx.db.query('daily').withIndex('by_day_player', q => q.eq('day', a.day).eq('player', a.player)).first();
    if (!seen) await ctx.db.insert('daily', a);
  },
});

/** Everyone's daily scores for a day, as counts per score. */
export const dailyScores = query({
  args: { day: v.string() },
  handler: async (ctx, { day }) => {
    const rows = await ctx.db.query('daily').withIndex('by_day', q => q.eq('day', day)).collect();
    const hist: Record<number, number> = {};
    for (const r of rows) hist[r.score] = (hist[r.score] ?? 0) + 1;
    return hist;
  },
});
