// The daily roll's shared picks, via Convex. Optional: with no VITE_CONVEX_URL,
// or offline, the daily still works and just doesn't show what others backed.
import { ConvexHttpClient } from 'convex/browser';
import { api } from '../../convex/_generated/api';

const url = import.meta.env.VITE_CONVEX_URL as string | undefined;
const client = url ? new ConvexHttpClient(url) : null;

/** Same anonymous id as Rare Air's quiz. */
function playerId(): string {
  const k = 'rare-air:player';
  try {
    let id = localStorage.getItem(k);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(k, id); }
    return id;
  } catch {
    return 'anon';
  }
}

export interface PickStats { total: number; right: number; picks: Record<string, number> }

export const rollLive = {
  enabled: !!client,
  send(day: string, pick: string, right: boolean) {
    if (!client) return;
    client.mutation(api.roll.pick, { day, player: playerId(), pick, right }).catch(() => {});
  },
  async stats(day: string): Promise<PickStats | null> {
    if (!client) return null;
    try {
      return await Promise.race([
        client.query(api.roll.stats, { day }),
        new Promise<null>(r => setTimeout(() => r(null), 4000)),
      ]);
    } catch {
      return null;
    }
  },
};
