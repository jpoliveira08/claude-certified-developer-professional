// LAB 03·3 · Cost doubled overnight. Find the deploy that did it.   (~20 min, offline)
//
// ═══ 1. THE BIG PICTURE ═══════════════════════════════════════════════════════════════════════════════════════════
// - Your monthly Claude bill doubled, but the number of requests is flat. So each request got more expensive.
// - You suspect PROMPT CACHING stopped working after a release. Caching saves money only if the start of the prompt
//   is byte-for-byte identical between requests.
// - You have 60 consecutive call records. Each has a hash of the prompt's start and the token counts.
// - You will measure the cache hit ratio over time, find the moment it collapsed, and see what changed in the prompt.
// - The question this lab answers: WHEN did caching break, and WHAT change in the prompt start broke it?
//
// ═══ 2. WORDS USED IN THIS LAB ════════════════════════════════════════════════════════════════════════════════════
// - prompt caching : Claude can reuse the already-processed BEGINNING of a prompt at a much lower price, if the next
//                    request starts with exactly the same text. (Full explanation: 06-cost-latency/README.md.)
// - prefix         : that beginning part: here the system prompt plus the tool definitions.
// - prefixHash     : a short fingerprint of the prefix. Same text -> same hash. ANY change -> a different hash.
// - cacheWrite     : tokens stored into the cache on this call (costs a bit MORE than normal input).
// - cacheRead      : tokens served from the cache (costs far LESS than normal input). This is the saving.
// - input          : normal, uncached input tokens (here the user's new part, 200 tokens).
// - hit ratio      : cacheRead / (cacheRead + cacheWrite + input). 1 = everything came cheaply from cache, 0 = nothing did.
// - bucket         : a slice of consecutive records (here 10 records). Lets you see the trend over time.
//
// ═══ 3. THE DATA (generated, don't edit) ══════════════════════════════════════════════════════════════════════════
// - 60 rows, in time order (`i` = position). The release shipped at row 30.
// - Rows 0-29: prefixHash 'sys-v7' every time. Row 0 writes the 4000-token prefix into the cache (cacheWrite 4000);
//   rows 1-29 read it (cacheRead 4000). Each row also has 200 normal input tokens.
// - Rows 30-59: prefixHash 'sys-v7+time-30', 'sys-v7+time-31', ... a different value every row. Each row now writes
//   4000 tokens to the cache and reads 0.
// - ASSUMPTION: the data is simplified and perfectly regular. Real logs are noisier (ratios like 0.9 vs 0.6, not 0.95 vs 0).
//   Also real systems rarely give you a prefixHash for free; here it stands in for "diff the prompt before vs after".
//
// ═══ 4. WORKED EXAMPLE (round numbers) ════════════════════════════════════════════════════════════════════════════
// A healthy bucket: 10 rows, each read 4000, write 0, input 200.
//   sums: read 40000, write 0, input 2000  -> 40000 / (40000 + 0 + 2000) = 0.952
// A broken bucket: 10 rows, each read 0, write 4000, input 200.
//   sums: read 0, write 40000, input 2000  -> 0 / 42000 = 0
// Plot of buckets: 0.86 0.95 0.95 0 0 0.  The cliff between bucket 2 and 3 says "something happened at rows 30-39".
//
// ═══ 5. YOUR 3 TODOs (1 is a building block, 2 uses it, 3 explains the result) ═══════════════════════════════════
//   TODO 1  hitRatio(rows)         Sum the three token kinds over some rows, return read / total.     -> used by TODO 2
//   TODO 2  buckets                Split 60 rows into 6 buckets of 10, compute each ratio, find the
//                                  first bucket below 0.5.                                              -> WHEN it broke
//   TODO 3  firstPrefixChange()    Find the first row whose prefixHash differs from the row before it.  -> exact row, WHAT changed
//   (TODO 3 is numbered after TODO 2 in the file only because of where its code sits; do them in any order.)
//
// ═══ 6. DONE WHEN ═════════════════════════════════════════════════════════════════════════════════════════════════
// - All 5 checks print PASS.
// - A correct run prints:  bucket ratios: 0.86 0.95 0.95 0.00 0.00 0.00
//   with overall ratio 0.460, first bad bucket #3 (rows 30-39), prefix change at row 30.
// - You answered the reflection questions at the bottom.
//
// ═══ 7. STUCK? ════════════════════════════════════════════════════════════════════════════════════════════════════
// 06-cost-latency/README.md → topic 2 "Prompt caching" (open it only if you can't explain a cache hit).
// Hint ladder: TODO 1: use reduce three times (one per field) and divide at the end; guard against a total of 0.
//              TODO 2: a for loop with `b += 10` and rows.slice(b, b + 10); then buckets.findIndex(...) for the first < 0.5.
//              TODO 3: loop from i = 1, compare rs[i].prefixHash with rs[i - 1].prefixHash.
// Run: node 03-observability/labs/03-cache-miss-hunt.ts
import { check, finish } from '../../lib/sim.ts';

type Row = { i: number; prefixHash: string; input: number; cacheRead: number; cacheWrite: number };

// Generated data (don't edit): the release shipped at record 30.
const rows: Row[] = Array.from({ length: 60 }, (_, i) =>
  i < 30
    ? { i, prefixHash: 'sys-v7', input: 200, cacheRead: i === 0 ? 0 : 4000, cacheWrite: i === 0 ? 4000 : 0 }
    : { i, prefixHash: `sys-v7+time-${i}`, input: 200, cacheRead: 0, cacheWrite: 4000 },
);

function hitRatio(rs: Row[]): number {
  // TODO 1: sum cacheRead, cacheWrite and input over `rs`, then return cacheRead / (all three). Return 0 if the total is 0.
  //   WHY: this single number says "how much of my prompt came cheaply from the cache". It is the metric a dashboard would chart.
  //   Use SUMS over the rows (not an average of per-row ratios).
  //   Example: 10 healthy rows -> read 40000, write 0, input 2000 -> 40000 / 42000 = 0.952.
  //   The first bucket is lower (0.86) because row 0 had to write the cache once: (9 x 4000) / (36000 + 4000 + 2000) = 0.857.
  const read = rs.reduce((s, r) => s + r.cacheRead, 0);
  const write = rs.reduce((s, r) => s + r.cacheWrite, 0);
  const input = rs.reduce((s, r) => s + r.input, 0);
  const total = read + write + input;
  return total === 0 ? 0 : read / total;
}

function firstPrefixChange(rs: Row[]): number {
  // TODO 3: return the index (position in rs) of the first row whose prefixHash !== the previous row's prefixHash.
  //   WHY: the bucket view tells you "somewhere in rows 30-39"; this tells you the EXACT row, which you match to a deploy time.
  //   Return -1 if it never changes. Start the loop at 1 (row 0 has no previous row).
  //   Example: hashes ['a','a','b'] -> index 2.
  for (let i = 1; i < rs.length; i++) if (rs[i]!.prefixHash !== rs[i - 1]!.prefixHash) return i;

  return -1;
}

// TODO 2: bucket the rows by 10 (rows.slice(0, 10), rows.slice(10, 20), ...), push each bucket's hitRatio into `buckets`,
//   and set firstBadBucket to the index of the first bucket whose ratio is below 0.5 (or -1).
//   WHY: one overall number (0.46) hides WHEN things went wrong; a per-bucket trend shows the cliff.
//   0.5 is just a round "clearly broken" threshold for this lab; healthy buckets sit near 0.95.
//   Example: ratios 0.86 0.95 0.95 0.00 ... -> first one below 0.5 is index 3 (records 30-39).
const buckets: number[] = [];
for (let b = 0; b < rows.length; b += 10) buckets.push(hitRatio(rows.slice(b, b + 10)));
let firstBadBucket = buckets.findIndex((r) => r < 0.5);
console.log('bucket ratios:', buckets.map((r) => r.toFixed(2)).join(' '));

check('overall ratio is about 0.46', Math.abs(hitRatio(rows) - 0.46) < 0.01, `(got ${hitRatio(rows).toFixed(3)})`);
check('first bucket (has the initial write) ~0.86', buckets[0] !== undefined && Math.abs(buckets[0] - 0.857) < 0.01);
check('healthy buckets ~0.95', buckets[1] !== undefined && Math.abs(buckets[1] - 0.952) < 0.01);
check('first bad bucket is #3 (records 30-39)', firstBadBucket === 3);
check('prefix changed at record 30', firstPrefixChange(rows) === 30);
finish();

// ═══ REFLECTION (fill in as bullets; a model answer is in labs/ANSWERS.md) ═══
// 1. Look at the new prefixHash values. What was added to the system prompt, and where? Why does that break caching?
// A: A per-request timestamp at the start of the prompt. Caching needs an identical prefix, so a value that changes every request makes every prefix new

// 2. Write the one-line fix. (Hint: static content first, dynamic content last.)
// A: Put the timestamp after the cache breakpoint (end of the prompt), or drop it. Static content first, dynamic content last

// 3. Which dashboard metric would have caught this within minutes? What alert threshold would you set?
// A: Cache hit ratio. Normal is about 0.95, so alert when it falls below about 0.7 for a few minutes

// 4. Request volume was flat. Why would an "alert on request count" never have fired?
// A: Request volume stayed flat. Only the cost per request changed, and a count alert cannot see that
