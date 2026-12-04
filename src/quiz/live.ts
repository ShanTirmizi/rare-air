// Real players, via Convex: every answer is counted (anonymously) so rarity can come
// from what people actually say, and daily scores give a real "higher than X%".
// Everything here is optional: with no VITE_CONVEX_URL, or offline, the game runs on
// its estimates alone and nothing waits on the network.
import { ConvexHttpClient } from 'convex/browser';
import { api } from '../../convex/_generated/api';

const url = import.meta.env.VITE_CONVEX_URL as string | undefined;
const client = url ? new ConvexHttpClient(url) : null;

/** A random id kept in this browser. No names, no accounts. */
function playerId(): string {
  const k = 'rare-air:player';
  try {
    let id = localStorage.getItem(k);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(k, id);
    }
    return id;
  } catch {
    return 'anon';
  }
}
const player = playerId();

const stats = new Map<string, Record<string, number>>();
const pending = new Map<string, Promise<void>>();

export const live = {
  enabled: !!client,

  /** Start loading how many players gave each answer to this prompt. */
  prefetch(promptId: string) {
    if (!client || stats.has(promptId) || pending.has(promptId)) return;
    pending.set(promptId, client.query(api.plays.stats, { promptId }).then(s => { stats.set(promptId, s); }).catch(() => {}).finally(() => pending.delete(promptId)));
  },

  /** Counts for a prompt if they've arrived (never waits). */
  counts(promptId: string): Record<string, number> | undefined {
    return stats.get(promptId);
  },

  /** Wait briefly for counts, for the result screen. */
  async countsSoon(promptId: string, ms = 600): Promise<Record<string, number> | undefined> {
    const p = pending.get(promptId);
    if (p) await Promise.race([p, new Promise(r => setTimeout(r, ms))]);
    return stats.get(promptId);
  },

  /** Count an answer (null for a skip, timeout or wrong answer). Fire and forget. */
  record(promptId: string, key: string | null, mode: string, day?: string) {
    if (!client) return;
    // Our own answer, so the result screen counts it straight away.
    if (key) {
      const s = stats.get(promptId);
      if (s) s[key] = (s[key] ?? 0) + 1;
    }
    client.mutation(api.plays.answer, { promptId, key, player, mode, day }).catch(() => {});
  },

  /** Save today's score, then return everyone's scores for today ({score: count}). */
  async daily(day: string, score: number | null): Promise<Record<number, number> | null> {
    if (!client) return null;
    try {
      if (score !== null) await client.mutation(api.plays.finishDaily, { day, player, score });
      return await client.query(api.plays.dailyScores, { day });
    } catch {
      return null;
    }
  },
};
