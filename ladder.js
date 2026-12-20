/* Word Ladder Solver: the rules and the search. Works in a page (window.WordLadder) and in Node.

   A ladder goes from one word to another of the same length, changing one
   letter at a time, and every word on the way must be a real word. The best
   ladder is the shortest; among the shortest, the one made of the most
   everyday words. */
(function (root) {
  "use strict";

  const Words = (root.Playset && root.Playset.words) || require("playset-words");
  const Random = (root.Playset && root.Playset.random) || require("playset/utils").random;

  const MAX = 15; // the longest word the page takes
  const RARE = 18; // the cost of a word that isn't among the most used ones

  /** What a typed word becomes: lowercase a to z only, at most 15 letters. */
  function cleanWord(text) {
    return String(text || "").toLowerCase().replace(/[^a-z]/g, "").slice(0, MAX);
  }

  /** Where two words of the same length differ: the positions, in order. */
  function changes(a, b) {
    const out = [];
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) out.push(i);
    return out;
  }

  /* ---------- the dictionary ----------
     ENABLE gives the words; each costs about how surprising it is (in bits,
     from how often it's used), so everyday words cost least. Words of each
     length are grouped by pattern ("c?t" holds cat, cot and cut), so a word's
     neighbors are a few lookups away. */
  let words = null;
  let costs = null;
  const patterns = new Map(); // length -> Map(pattern -> [words])

  function dictionary() {
    if (!words) {
      words = Words.list("enable");
      costs = Words.wordCosts({ ranked: Words.list("common"), all: words, rank: 1, rare: RARE });
    }
    return { words, costs };
  }

  function byPattern(n) {
    if (!patterns.has(n)) {
      const map = new Map();
      for (const w of dictionary().words) {
        if (w.length !== n) continue;
        for (let i = 0; i < n; i++) {
          const p = w.slice(0, i) + "?" + w.slice(i + 1);
          if (!map.has(p)) map.set(p, []);
          map.get(p).push(w);
        }
      }
      patterns.set(n, map);
    }
    return patterns.get(n);
  }

  /** Whether `word` is in the word list. */
  function isWord(word) {
    dictionary();
    return costs.has(word);
  }

  /** How surprising `word` is: low for everyday words, 18 for rare ones and for words not in the list. */
  function cost(word) {
    dictionary();
    return costs.has(word) ? costs.get(word) : RARE;
  }

  /** Every word one letter away from `word`, plus any of `extra` (the two ends, which may not be in the list). */
  function oneAway(word, extra = []) {
    const map = byPattern(word.length);
    const out = new Set();
    for (let i = 0; i < word.length; i++) {
      const p = word.slice(0, i) + "?" + word.slice(i + 1);
      for (const w of map.get(p) || []) if (w !== word) out.add(w);
    }
    for (const w of extra) if (w !== word && w.length === word.length && changes(w, word).length === 1) out.add(w);
    return [...out];
  }

  /** How many steps each word is from `start`, out to `limit` steps (a Map). */
  function distances(start, extra = [], limit = Infinity) {
    const dist = new Map([[start, 0]]);
    let layer = [start];
    for (let d = 1; layer.length && d <= limit; d++) {
      const next = [];
      for (const w of layer) {
        for (const v of oneAway(w, extra)) {
          if (!dist.has(v)) { dist.set(v, d); next.push(v); }
        }
      }
      layer = next;
    }
    return dist;
  }

  /**
   * The shortest ladders from `from` to `to`, the most everyday first (by their
   * rarest word, then by all their words together):
   * { ladders: [[from, …, to], …], steps, missing } where `missing` lists the
   * ends that aren't in the word list (the ladder can still start or end there).
   * Gives `error: "length"` when the words differ in length, `"none"` when no
   * ladder joins them. At most `limit` ladders.
   */
  function solve(from, to, { limit = 50 } = {}) {
    from = cleanWord(from);
    to = cleanWord(to);
    const missing = [from, to].filter((w, i, all) => w && !isWord(w) && all.indexOf(w) === i);
    if (!from || !to) return { ladders: [], steps: 0, missing, error: "empty" };
    if (from.length !== to.length) return { ladders: [], steps: 0, missing, error: "length" };
    if (from === to) return { ladders: [[from]], steps: 0, missing };
    const ends = [from, to];
    const fromStart = distances(from, ends);
    const steps = fromStart.get(to);
    if (steps === undefined) return { ladders: [], steps: 0, missing, error: "none" };
    const fromEnd = distances(to, ends, steps);
    const onPath = (w) => fromStart.get(w) + (fromEnd.has(w) ? fromEnd.get(w) : Infinity) === steps;

    // The next rungs from each word on a shortest ladder.
    const layers = Array.from({ length: steps + 1 }, () => []);
    for (const [w, d] of fromStart) if (d <= steps && onPath(w)) layers[d].push(w);
    const next = new Map();
    for (let d = 0; d < steps; d++) {
      for (const w of layers[d]) next.set(w, oneAway(w, ends).filter((v) => fromStart.get(v) === d + 1 && onPath(v)));
    }
    const price = (v) => (v === to ? 0 : cost(v));

    // A ladder is only as good as its rarest word, so the ladders come out by
    // their rarest word first, then by their total cost: each round allows a
    // little rarer word than the last and adds the new ladders it finds.
    const levels = [...new Set(layers.slice(1, -1).flat().map(cost))].sort((a, b) => a - b);
    const ladders = [];
    const seen = new Set();
    for (const level of levels.length ? levels : [0]) {
      const ok = (v) => v === to || cost(v) <= level;
      // The cheapest way on from each word, using only words allowed this round.
      const best = new Map([[to, 0]]);
      for (let d = steps - 1; d >= 0; d--) {
        for (const w of layers[d]) {
          let low = Infinity;
          for (const v of next.get(w)) if (ok(v) && best.has(v)) low = Math.min(low, price(v) + best.get(v));
          if (low < Infinity) best.set(w, low);
        }
      }
      if (!best.has(from)) continue;
      // Best first: with the cheapest way on known exactly, finished ladders come out in order of cost.
      const queue = [{ path: [from], spent: 0, score: best.get(from) }];
      for (let pops = 0; queue.length && ladders.length < limit && pops < 20000; pops++) {
        let at = 0;
        for (let i = 1; i < queue.length; i++) {
          const a = queue[i], b = queue[at];
          if (a.score < b.score || (a.score === b.score && a.path.join() < b.path.join())) at = i;
        }
        const { path, spent } = queue.splice(at, 1)[0];
        const last = path[path.length - 1];
        if (last === to) {
          const key = path.join(" ");
          if (!seen.has(key)) { seen.add(key); ladders.push(path); }
          continue;
        }
        for (const v of next.get(last)) {
          if (!ok(v) || !best.has(v)) continue;
          const more = spent + price(v);
          queue.push({ path: [...path, v], spent: more, score: more + best.get(v) });
        }
      }
      if (ladders.length >= limit) break;
    }
    return { ladders, steps, missing };
  }

  /**
   * A random pair of everyday words that a ladder of 4 to 6 steps joins,
   * 4 or 5 letters long, not the same as `last` ([from, to]).
   */
  function randomPair(rng = Math.random, last = []) {
    const everyday = (w) => cost(w) < 13; // about the 8,000 most used words
    for (let tries = 0; tries < 50; tries++) {
      const n = rng() < 0.6 ? 4 : 5;
      const pool = dictionary().words.filter((w) => w.length === n && everyday(w));
      const from = Random.another(pool, last[0], rng);
      const dist = distances(from, [], 6);
      const ends = [...dist].filter(([w, d]) => d >= 4 && everyday(w)).map(([w]) => w);
      if (ends.length) return [from, Random.another(ends, last[1], rng)];
    }
    return ["cold", "warm"];
  }

  /** A saved game: { from, to }, whatever was stored. */
  function normalize(saved) {
    const s = saved && typeof saved === "object" ? saved : {};
    return {
      from: typeof s.from === "string" ? cleanWord(s.from) : "",
      to: typeof s.to === "string" ? cleanWord(s.to) : "",
    };
  }

  const api = { MAX, RARE, cleanWord, changes, isWord, cost, oneAway, distances, solve, randomPair, normalize };
  root.WordLadder = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
