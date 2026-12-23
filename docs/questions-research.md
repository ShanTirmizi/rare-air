# What makes these questions fun

Notes from December 2026, used to edit the prompt bank (`src/quiz/data/bank-edits.ts`).

## Findings

**1. Ask about something familiar that has a long tail.**
Krillion, the closest game to ours, uses everyday categories (a fruit, a yoga or ballet move) and rewards going past the first thing you think of ([Beebom](https://beebom.com/puzzle/how-to-play-krillion/), [MobileSyrup](https://mobilesyrup.com/2026/11/30/trivia-game-krillion-dive-deep-rare-answers)). An analysis of Pointless found the same shape in good questions: a few obvious answers, a middle, and a long tail few people name ([The Aperiodical](https://aperiodical.com/2013/07/how-to-win-at-pointless/)). "Name a country that borders Germany" has that shape. "Name a city in Jiangxi" has only the tail.

**2. The first answer should come in seconds; the fun is turning it down.**
Quiz setters open easy and grade upwards, and one says that people simply "feel good knowing something" ([Royal Television Society](https://rts.org.uk/article/meet-question-setters-brains-behind-your-favourite-quiz-shows)). If nothing comes to mind in 25 seconds there is no choice to make, only a blank.

**3. Places and pictures beat letters and lists.**
A quiz writer who has worked on Family Feud says questions of opinion are more fun than lists like "food starting with B" ([interview](https://howtowingameshows.com/2017/03/28/interview-with-hard-quiz-question-writer-gerard-mcculloch-part-ii/)). Ours must have right answers, but the lesson carries: flags, coasts, mountains and hosts give players something to picture. Counting letters doesn't.

**4. Being marked wrong unfairly is what annoys people.**
In a [Hacker News thread on Travle](https://brianlovin.com/hn/38456692), one player was frustrated at being penalised for a real road route and asked for "much clearer instructions". Mastermind's setters rewrite questions to head off half-right answers (RTS, above). A Tes guide warns against disputed ground, with Ulster's six or nine counties as its example ([Tes](https://www.tes.com/news/seven-rules-writing-good-quiz-show-question)). So: put the ruling in the prompt, in a few words, and accept anything arguable.

**5. A missed answer should make you say "oh, of course".**
Both the Tes guide and the RTS setters use that test; a hard question whose answer "means nothing" is pointless. It is also why people return to geography games: "I feel like I'm actually learning something" (the Travle thread). Near-copies of a question teach nothing new.

## What this meant for our bank

| Problem found | What we did |
|---|---|
| Hard mostly means obscure provinces: Goiás, Anhui, Chugoku | Dropped 18, the most the 170 floor allows. 44 more are in `DROP_NEXT`, waiting for better hard prompts |
| 75 size and population prompts that feel like one question | Kept 34, and gave bare numbers a comparison ("about four UKs") |
| The same list asked twice, such as "a city in Germany" with and without Berlin | Kept the better one |
| Letter counting and overlapping word endings | Dropped 18 |
| Officialese: "as the Census Bureau draws it", "voivodeship" | Reworded |
| Provinces with no way in | Added a true clue: "Sichuan, China (panda country)" |

The gap to fill is **hard prompts about familiar things**: a rare angle on a known place, not a known angle on a rare one.

## Checklist for a new prompt

1. Can most UK adults name one answer within about five seconds?
2. Are there at least three answers they would kick themselves for missing?
3. Can it be read once and understood? Is any ruling in the prompt itself?
4. Would two reasonable people agree on the answers? If not, accept both readings.
5. Is it a different question from its neighbours, not a new number or letter?

## How far to trust this

- We found no body of player complaints about Krillion, and little direct evidence on Sporcle. Finding 4 rests mainly on Travle and on professional setters.
- JetPunk's pages blocked us. Search summaries of [two](https://www.jetpunk.com/users/kilonova/blog/40-tips-and-60000-takes) [guides](https://www.jetpunk.com/users/nichster/blog/advice-for-jetpunkers-trying-to-get-more-quiz-takes) by quiz makers favour mainstream topics, clear titles, short answer lists and quick error fixes.
- The judgement of what UK adults can name is ours, not a survey. Real answer data should overrule it.
