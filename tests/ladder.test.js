// Word Ladder checks. Run with: npm test, or node tests/ladder.test.js
"use strict";
const L = require("../ladder.js");
const W = require("anna-gram");
const Random = require("playset/utils").random;

const { check, eq, section, done } = require("./check.js").suite();

const WORDS = new Set(W.list("enable").filter((w) => !W.isRude(w))); // the words a ladder may use
const ABC = "abcdefghijklmnopqrstuvwxyz";

/** Every word one letter from `w`, found by trying every letter in every place. */
function plainNeighbors(w, extra = []) {
  const out = [];
  for (let i = 0; i < w.length; i++) {
    for (const c of ABC) {
      if (c === w[i]) continue;
      const v = w.slice(0, i) + c + w.slice(i + 1);
      if (WORDS.has(v) || extra.includes(v)) out.push(v);
    }
  }
  return out;
}
/** Every shortest ladder, by plain breadth-first search (only for pairs with few of them). */
function plainLadders(from, to) {
  const ends = [from, to];
  const dist = new Map([[from, 0]]);
  const back = new Map();
  let layer = [from];
  while (layer.length && !dist.has(to)) {
    const next = [];
    for (const w of layer) {
      for (const v of plainNeighbors(w, ends)) {
        if (!dist.has(v)) { dist.set(v, dist.get(w) + 1); back.set(v, [w]); next.push(v); }
        else if (dist.get(v) === dist.get(w) + 1) back.get(v).push(w);
      }
    }
    layer = next;
  }
  if (!dist.has(to)) return [];
  const walk = (w) => (w === from ? [[from]] : back.get(w).flatMap((p) => walk(p).map((path) => [...path, w])));
  return walk(to);
}
const isLadder = (path, from, to) => path[0] === from && path[path.length - 1] === to &&
  path.slice(1).every((w, i) => L.changes(path[i], w).length === 1) &&
  path.slice(1, -1).every((w) => WORDS.has(w));
const rarest = (path) => Math.max(0, ...path.slice(1, -1).map(L.cost));
const total = (path) => path.slice(1, -1).reduce((s, w) => s + L.cost(w), 0);

section("words", () => {
  eq("typed words: lowercase a to z, at most 15 letters", ["Cold", " w-a r m ", "x".repeat(20), null].map(L.cleanWord), ["cold", "warm", "x".repeat(15), ""]);
  eq("where two words differ", [L.changes("cold", "cord"), L.changes("cold", "warm"), L.changes("cat", "cat")], [[2], [0, 1, 2, 3], []]);
  eq("in the list", ["cold", "cord", "qzxv"].map(L.isWord), [true, true, false]);
  check("everyday words cost less than rare ones", L.cost("cold") < L.cost("cord") && L.cost("cord") < L.cost("tye") && L.cost("qzxv") === L.RARE);
  const plain = plainNeighbors("cold").sort();
  eq("neighbors: every word one letter away", L.oneAway("cold").sort(), plain);
  check("including an end that isn't a word", L.oneAway("cole", ["cqle"]).includes("cqle") && !L.oneAway("cold", ["cqle"]).includes("cqle"));
});

section("the shortest ladders match a plain search", () => {
  for (const [from, to] of [["cat", "dog"], ["ape", "man"], ["head", "tail"], ["love", "hate"], ["wheat", "bread"], ["cold", "warm"]]) {
    const r = L.solve(from, to);
    const plain = plainLadders(from, to);
    eq(`${from} → ${to}: the fewest steps`, r.steps, plain[0].length - 1);
    if (plain.length <= 50) eq(`${from} → ${to}: every shortest ladder, once each`, r.ladders.map((p) => p.join(" ")).sort(), plain.map((p) => p.join(" ")).sort());
    check(`${from} → ${to}: each ladder is real words, one letter at a time`, r.ladders.every((p) => isLadder(p, from, to) && p.length === r.steps + 1));
    const order = r.ladders.every((p, i) => !i || rarest(r.ladders[i - 1]) < rarest(p) || (rarest(r.ladders[i - 1]) === rarest(p) && total(r.ladders[i - 1]) <= total(p) + 1e-9));
    check(`${from} → ${to}: ladders with rarer words come later`, order);
  }
  eq("ape → man: the everyday ladder first", L.solve("ape", "man").ladders[0], ["ape", "apt", "opt", "oat", "mat", "man"]);
  eq("cold → warm: the classic", L.solve("cold", "warm").ladders[0], ["cold", "cord", "word", "ward", "warm"]);
  const many = L.solve("stone", "money");
  check("a pair with many ladders gives at most 50, all shortest", many.ladders.length <= 50 && many.ladders.every((p) => isLadder(p, "stone", "money") && p.length === many.steps + 1));
  eq("upper case is fine", L.solve("CAT", "Dog").steps, 3);
});

section("when there's no ladder", () => {
  eq("different lengths", L.solve("cat", "door").error, "length");
  eq("a word missing", [L.solve("", "door").error, L.solve("cat", "").error], ["empty", "empty"]);
  eq("the same word", [L.solve("cat", "cat").steps, L.solve("cat", "cat").ladders], [0, [["cat"]]]);
  eq("nothing joins them", L.solve("zzz", "cat").error, "none");
  const odd = L.solve("cqt", "dog");
  eq("an end that isn't a word still works, and is named", [odd.steps, odd.missing], [plainLadders("cqt", "dog")[0].length - 1, ["cqt"]]);
  check("and its ladder steps off it at once", isLadder(odd.ladders[0], "cqt", "dog"));
});

section("random pairs", () => {
  const rng = Random.seeded(5);
  let last = [];
  for (let i = 0; i < 5; i++) {
    const [from, to] = L.randomPair(rng, last);
    const r = L.solve(from, to);
    check(`pair ${i + 1} (${from} → ${to}): everyday words of 4 or 5 letters`, from.length === to.length && [4, 5].includes(from.length) && L.cost(from) < 13 && L.cost(to) < 13);
    check(`pair ${i + 1}: 4 to 6 steps apart`, r.steps >= 4 && r.steps <= 6, r.steps);
    check(`pair ${i + 1}: not the last start again`, from !== last[0]);
    last = [from, to];
  }
});

section("rude words", () => {
  const rng = Random.seeded(11);
  const shown = [];
  for (let i = 0; i < 25; i++) shown.push(...L.randomPair(rng));
  eq("never in a random pair", shown.filter(W.isRude), []);
  eq("never a rung", L.solve("hats", "sots").ladders.flat().filter(W.isRude), []);
  check("but one that's typed still works", L.solve("shit", "shot").steps === 1 && !L.solve("shit", "shot").missing.length);
});

section("saves", () => {
  eq("nothing saved", L.normalize(null), { from: "", to: "", rungs: [], by: [], vs: 0, first: false });
  eq("a good save", L.normalize({ from: "cold", to: "warm", rungs: ["cord", "card"], by: [0, 1] }), { from: "cold", to: "warm", rungs: ["cord", "card"], by: [0, 1], vs: 0, first: false });
  eq("rungs that don't follow are dropped", L.normalize({ from: "cold", to: "warm", rungs: ["cord", "warm", "card"] }).rungs, ["cord"]);
  eq("nothing goes on past the end", L.normalize({ from: "cat", to: "cot", rungs: ["cot", "dot"] }).rungs, ["cot"]);
  eq("a broken one", L.normalize({ from: 5, to: "W4RM!" }), { from: "", to: "wrm", rungs: [], by: [], vs: 0, first: false });
  eq("a good step", L.problem("cold", "cord", "warm"), "");
  eq("an end that isn't in the list is fine", L.problem("cat", "caz", "caz"), "");
  eq("not a word", L.problem("cold", "cxld", "warm"), "CXLD isn't in the word list.");
  eq("two letters at once", L.problem("cold", "card", "warm"), "CARD changes 2 letters. Change just one.");
  eq("no change", L.problem("cold", "cold", "warm"), "Change one letter.");
  eq("the wrong length", L.problem("cold", "col", "warm"), "It needs 4 letters.");
});

// The duel: no letter comes back to a place, and MinnieMax's answers against a plain full search.
{
  const go = ["cat", "cot", "dot"];
  const moves = L.duelMoves(go, "zoo");
  check("no letter comes back to its place", moves.length > 5 && moves.every((w) => w[0] !== "c" && w[0] !== "d" && w[1] !== "a" && w[1] !== "o" || L.changes("dot", w)[0] === 2 || (L.changes("dot", w)[0] === 0 && w[0] !== "c") || (L.changes("dot", w)[0] === 1 && w[1] !== "a")), moves);
  check("cat can't come back", !L.duelMoves(["cat", "cot"], "zoo").includes("cat"));
  eq("a letter that's been there", L.duelProblem(["cat", "cot"], "cat", "zoo"), "A has already been letter 2. Look up that column.");
  eq("a fine word", L.duelProblem(["cat", "cot"], "dot", "zoo"), "");
  eq("over once the last word is on", L.duelMoves(["cat", "cot"], "cot"), []);
  check("an end that isn't in the list can be landed on", L.duelMoves(["cat"], "czt").includes("czt"));
  eq("a duel saved with a word it doesn't allow", L.normalize({ from: "cat", to: "zoo", rungs: ["cot", "cat"], vs: 1 }).rungs, ["cot"]);
  const MinnieMax = require("minnie-max");
  const plain = (words, to) => { const m = L.duelMoves(words, to); return !!m.length && m.some((w) => !plain([...words, w], to)); }; // can the player to move win?
  const count = (words, to, cap) => { let n = 0; const go = (w) => { if (++n > cap) return; for (const m of L.duelMoves(w, to)) go([...w, m]); }; go(words); return n; };
  (async () => {
    const engine = new MinnieMax({ ...L.duelRules, initialState: { words: ["cat"], to: "dog" }, efforts: { low: 250 }, effort: "low" });
    let seed = 5, tested = 0, right = 0, wrong = 0;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let tries = 0; tries < 400 && tested < 40; tries++) {
      const [from, to] = L.randomPair(rnd, [], true);
      const words = [from];
      while (words.length < 40 && count(words, to, 400) > 400) { const m = L.duelMoves(words, to); words.push(m[Math.floor(rnd() * m.length)]); }
      if (!L.duelMoves(words, to).length) continue;
      const scored = await engine.getScoredMoves({ words, to }, 1);
      const { outcome } = MinnieMax.readScore(scored[0], L.WIN);
      tested++;
      if (outcome === (plain(words, to) ? "win" : "lose")) right++;
      else if (outcome !== "even") wrong++; // ("even" only says it ran out of time to tell)
    }
    check("near a duel's end, MinnieMax never says the wrong player can force a win", tested >= 30 && !wrong, { tested, wrong });
    check("and nearly always knows who can", right >= tested * 0.85, { tested, right });
    done();
  })();
}
