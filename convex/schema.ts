// Rare Air's database. Anonymous: a player is a random id made in their browser.
import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export default defineSchema({
  /** Every answer given, for auditing and recounts. `key` is null for a skip or a miss. */
  answers: defineTable({
    promptId: v.string(),
    key: v.union(v.string(), v.null()),
    player: v.string(),
    mode: v.string(),
    day: v.optional(v.string()),
  }).index('by_prompt_player', ['promptId', 'player']),
  /** How many players gave each correct answer to each prompt. */
  counts: defineTable({ promptId: v.string(), key: v.string(), n: v.number() })
    .index('by_prompt', ['promptId'])
    .index('by_prompt_key', ['promptId', 'key']),
  /** One finished daily climb per player per day. Score in points (metres ÷ 10). */
  daily: defineTable({ day: v.string(), player: v.string(), score: v.number() })
    .index('by_day', ['day'])
    .index('by_day_player', ['day', 'player']),
  /** Roll Call daily: who each player backed to win today's roll (first pick only). */
  rollPicks: defineTable({ day: v.string(), player: v.string(), pick: v.string(), right: v.optional(v.boolean()) })
    .index('by_day', ['day'])
    .index('by_day_player', ['day', 'player']),
});
