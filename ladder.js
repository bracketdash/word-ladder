/* Word Ladder: the rules and the search. Works in a page (window.WordLadder) and in Node.

   A ladder goes from one word to another of the same length, changing one
   letter at a time, and every word on the way must be a real word. The best
   ladder is the shortest; among the shortest, the one made of the most
   everyday words. */
(function (root) {
  "use strict";

  const Words = root.AnnaGram || require("anna-gram");
  // Swearing and slurs, which the page never brings up by itself. (A browser may hold an AnnaGram from before isRude.)
  const isRude = Words.isRude || (() => false);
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
     from how often it's used), so everyday words cost least. */
  let words = null;
  let costs = null;

  function dictionary() {
    if (!words) {
      words = Words.list("enable");
      costs = Words.wordCosts({ ranked: Words.list("common"), all: words, rank: 1, rare: RARE });
    }
    return { words, costs };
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

  /** Every word one letter away from `word` but the rude ones, plus any of `extra` (the two ends, which may be any word at all). */
  function oneAway(word, extra = []) {
    const out = new Set(Words.neighbors(word).filter((w) => !isRude(w)));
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
  function randomPair(rng = Math.random, last = [], duel = false) {
    const everyday = (w) => cost(w) < 13 && !isRude(w); // about the 8,000 most used words
    for (let tries = 0; tries < 50; tries++) {
      const n = rng() < 0.6 ? 4 : 5;
      const pool = dictionary().words.filter((w) => w.length === n && everyday(w));
      const from = Random.another(pool, last[0], rng);
      const dist = distances(from, [], 6);
      const ends = [...dist].filter(([w, d]) => d >= 4 && everyday(w)).map(([w]) => w);
      if (duel && duelMoves([from], ends[0] || from).length < 4) continue; // (or it could be over at once)
      if (ends.length) return [from, Random.another(ends, last[1], rng)];
    }
    return ["cold", "warm"];
  }

  /** What's wrong with stepping from `word` to `next` on the way to `to`, in words, or "" if it's fine. */
  function problem(word, next, to) {
    if (next.length !== word.length) return `It needs ${word.length} letters.`;
    const n = changes(word, next).length;
    const name = next.toUpperCase();
    if (!n) return "Change one letter.";
    if (n > 1) return `${name} changes ${n} letters. Change just one.`;
    if (next !== to && !isWord(next)) return `${name} isn't in the word list.`;
    return "";
  }

  /* ---------- a duel ----------
     Two players take turns adding a word to the same ladder. A letter can't come back to a place
     it's already been in, so a duel always ends: whoever lands on the last word wins, and so does
     whoever leaves the other with no word to add. */
  const WIN = 1000;
  const around = new Map(); // the words one letter from each word, once worked out

  /** Every word that can come next in a duel, after the words so far (the first one included). */
  function duelMoves(words, to) {
    const last = words[words.length - 1];
    if (last === to) return [];
    if (!around.has(last)) around.set(last, oneAway(last));
    const near = around.get(last);
    const all = changes(last, to).length === 1 && !near.includes(to) ? [...near, to] : near;
    return all.filter((w) => {
      const [i] = changes(last, w);
      return words.every((v) => v[i] !== w[i]);
    });
  }

  /** What's wrong with adding `next` to a duel, in words, or "" if it's fine. */
  function duelProblem(words, next, to) {
    const last = words[words.length - 1], why = problem(last, next, to);
    if (why) return why;
    const [i] = changes(last, next);
    if (words.some((v) => v[i] === next[i])) return `${next[i].toUpperCase()} has already been letter ${i + 1}. Look up that column.`;
    return duelMoves(words, to).includes(next) ? "" : `${next.toUpperCase()} isn't in the word list.`;
  }

  /** The rules as MinnieMax takes them. The state is { words, to }. */
  const duelRules = {
    getMoves: ({ state }) => duelMoves(state.words, state.to),
    getNextState: ({ state, player, move }) => ({ state: { words: [...state.words, move], to: state.to }, player: 3 - player }),
    isGameOver: ({ state }) => !duelMoves(state.words, state.to).length,
    /** A win for whoever added the last word once the other can't go on. Until then, a choice of safe words is worth a little. */
    getStateScore({ state, player, movesRemaining, lastPlayer }) {
      const moves = duelMoves(state.words, state.to);
      if (!moves.length) return player === lastPlayer ? WIN + movesRemaining : 0;
      if (player === lastPlayer) return 0;
      if (moves.includes(state.to)) return WIN / 2;
      return Math.min(20, moves.filter((w) => changes(w, state.to).length > 1).length);
    },
  };

  /**
   * A saved game, whatever was stored: { from, to, rungs, by }. `rungs` are the words after
   * the first, each one letter from the last; `by` has a 1 for each one the solver gave.
   * `vs` is who it's against: 0 for nobody, 1 for MinnieMax (which goes first if `first`), 2 for a friend.
   */
  function normalize(saved) {
    const s = saved && typeof saved === "object" ? saved : {};
    const vs = s.vs === 1 || s.vs === 2 ? s.vs : 0;
    const out = {
      from: typeof s.from === "string" ? cleanWord(s.from) : "",
      to: typeof s.to === "string" ? cleanWord(s.to) : "",
      rungs: [], by: [], vs, first: s.first === true,
    };
    let last = out.from;
    for (const [i, w] of (Array.isArray(s.rungs) ? s.rungs.slice(0, 200) : []).entries()) {
      if (typeof w !== "string" || cleanWord(w) !== w || w.length !== last.length || changes(last, w).length !== 1 || last === out.to || (vs && !duelMoves([out.from, ...out.rungs], out.to).includes(w))) break;
      out.rungs.push(w);
      out.by.push(Array.isArray(s.by) && s.by[i] === 1 ? 1 : 0);
      last = w;
    }
    return out;
  }

  const api = { MAX, RARE, cleanWord, changes, isWord, cost, oneAway, distances, solve, randomPair, problem, normalize, WIN, duelMoves, duelProblem, duelRules };
  root.WordLadder = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
