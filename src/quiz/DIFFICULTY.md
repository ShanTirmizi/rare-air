# How Rare Air rates difficulty and rarity

Rare Air asks open prompts ("Name a country that borders Germany") and accepts any
right answer. So there are two separate questions:

1. **How hard is the prompt?** How hard it is to think of *any* right answer in
   25 seconds. This sets its tier: easy, medium or hard.
2. **How rare is an answer?** How few players would think of *that* answer. This
   sets how far you climb.

## What makes an open geography prompt hard

Answering is a *category fluency* task: name a member of a category from memory.
Three things drive how hard that is:

- **How obscure the idea is.** "In Europe" needs no thought. "Doubly landlocked",
  "Melanesia" or "the Kyzylkum Desert" need you to know what the term means before
  you can start. Every prompt family has a hand-set obscurity `c` from 0 to 1.
  Conjunctions ("borders both China and Cambodia") and constraints you have to
  check letter by letter ("exactly 7 letters") get a higher `c`.
- **How well known the best answers are.** If even one answer is famous (Brazil for
  the Amazon), almost everyone gets it. If every answer is obscure (the neighbours
  of Burundi), most players are stuck. We use the familiarity of the three
  best-known answers.
- **Giveaways.** If an answer is named in the prompt ("Lake Malawi" → Malawi), it is
  easy whatever the other terms say.

How *many* answers there are turned out not to matter once those three are known:
the blind judges didn't rate prompts with few answers as harder. Every prompt has
at least six right answers (four for hand-written lists), so there is always a
spread of rare and common answers to find.

## The formula

A linear model fitted to blind judges' verdicts (easy 0, medium 1, hard 2), halved
to give d from 0 to 1 (`DIFFICULTY_MODEL` in `prompts.ts`):

```
judged = −0.40
       + 1.78 · c                                       (obscurity of the idea)
       + 1.19 · (1 − mean familiarity of the 3 best-known answers)
       − 0.22 · giveaway
       + theme offset   (flags +0.19, spelling +0.10, borders +0.09, capitals +0.03,
                         regions 0, physical −0.03, states −0.15, culture −0.27,
                         cities −0.29, size & people −0.31)
d = clamp(judged / 2, 0, 1)
```

Tiers: **easy** d < 0.30, **medium** 0.30–0.50, **hard** d ≥ 0.50.

A daily climb (and any mixed run) has two easy, three medium and two hard prompts
in rising order, no theme twice in a row and no theme more than twice.

## Familiarity

Every answer has a familiarity from 0 (least known) to 1 (best known).

- **Countries:** a blend of two signals. English Wikipedia pageviews (the median
  day of the last 60 days, so a news spike doesn't count, steadied slightly by
  population and area) count for 40%. A salience panel counts for 60%: two
  independent model raters scored every state from 1 to 10 for "how readily would a
  typical UK adult think of it?" They agreed within one point on 174 of 197 states
  (Spearman 0.95). Pageviews alone over-rate countries in the news and under-rate
  small famous ones (Monaco, Iceland).
- **Capitals:** their own pageviews, never far below their country's.
- **Cities:** size, map prominence, world-city and capital status, scaled by how
  well UK players know that country's towns, with hand-set floors for about 300
  famous cities.
- **States, rivers, peaks, islands…:** set by the writers of those lists, then
  checked by a second subagent.

## Rarity and points

We have no server and no other players' answers to count, so rarity comes from a
**survey panel**: for every prompt, a subagent estimated how many of 100 typical UK
players would give each right answer, taking the prompt into account. That matters
more than fame: North Dakota is obscure in general, but it's what half of players
say to "Name a US state that borders South Dakota"; Brazil dominates "the Amazon";
Ecuador gets a boost on "the Equator" from its name. The panel lists up to twelve
likely answers per prompt (all of them for small sets), in `src/quiz/data/survey.json`
(built by `scripts/quiz/merge-survey.ts`). Answers it didn't list share what's left,
spread by familiarity (`e^(5 · familiarity)`), and never outrank an answer it did
list. Without a survey entry, familiarity alone is used.

Answers are sorted from most to least likely. An answer's band depends on the share
of more common right answers above it (measured among answers that clearly fit):

| Band | Share of more common answers | Climb |
|---|---|---|
| Foothills | under 40% | +100 m |
| Treeline | 40–65% | +250 m |
| Snowline | 65–82% | +500 m |
| Death Zone | 82–94% | +750 m |
| Summit | 94% or more | +1,000 m |
| Detour | fits only on a technicality | +150 m |

So the best-known right answer is always Foothills, and the obscure tail climbs
highest. Answers that fit only on some readings (France for the Amazon, via French
Guiana; The Hague as a capital; a same-named town in another state) are accepted as
a Detour: never marked wrong, but no way to game the score.

The summit report's "higher than about X% of climbs" simulates 3,000 players on the
same prompts: each finds an answer with a chance that falls as the prompt gets
harder, and picks it from a flatter spread than the plain shares, since players in
this game aim for rare answers. It's an estimate, and the page says so.

## Checking the tiers

Independent subagents judged blind samples of prompts (the text only: no tier, no
answers) as easy, medium or hard for a typical UK adult with 25 seconds.

| | Round 1 (180 prompts) | Round 2 (150 prompts, all themes) |
|---|---|---|
| Judges agree with each other | 73% | 81% |
| First formula vs judges | 56% and 44% exact, r = 0.68 | 51–56% exact, r = 0.75 |
| Final formula vs judges | 72% exact, 99% within one tier | 68% exact, 99% within one tier |

Round 1 calibrated the first formula. Round 2 was scored blind against it, then
both rounds were pooled (229 prompts still in the bank) to fit the final model
(r = 0.76) and choose the tier cut-offs. Our tiers now agree with the judges about
as often as the judges agree with each other. The judges rate more prompts easy
than a 33/33/33 split; we follow them rather than force equal tiers, so the
bank is about two-thirds easy, with roughly 190 medium and 190 hard prompts.

## Checking the facts

- The country data (capitals, borders, landlocked, areas, populations) was checked
  line by line, and its findings fixed in `scripts/quiz/curation.ts` (e.g.
  Equatorial Guinea's capital moved to Ciudad de la Paz in January 2026).
- Every hand-written list (rivers, seas, ranges, lines, deserts, lakes, regions,
  flags, languages, currencies, organisations, states and provinces, physical
  features) and the generated cities were checked for completeness and correctness
  by a second subagent that didn't write them, going through the whole set for each
  prompt.
- Disputed or ambiguous facts are either left out (Israel's and Palestine's
  capitals, Western Sahara, Kashmir, the Kurils) or accepted as a Detour (borders
  through overseas territories, second capitals, transcontinental countries).
