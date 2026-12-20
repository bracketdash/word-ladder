/* Word Ladder Solver: the page. The rules and the search live in ladder.js. */
(() => {
  "use strict";
  const L = window.WordLadder;
  const STORAGE_KEY = "wordladder";

  const $ = (id) => document.getElementById(id);
  const el = {
    from: $("from"), to: $("to"), swap: $("swap"), random: $("random"), clear: $("clear"),
    status: $("status"), found: $("found"), total: $("total"), pager: $("pager"),
    prev: $("prev"), count: $("count"), next: $("next"), rungs: $("rungs"), missing: $("missing"),
  };

  let state = L.normalize(Playset.store.read(STORAGE_KEY)); // a broken save starts fresh
  let result = null; // the ladders for the current pair
  let pick = 0;      // which ladder is showing
  let timer = 0;
  const save = () => Playset.store.write(STORAGE_KEY, state);
  const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

  /* ---------- the words ---------- */

  function paintFields() {
    for (const key of ["from", "to"]) {
      const shown = el[key].value.toLowerCase().replace(/[^a-z]/g, "");
      if (shown !== state[key]) el[key].value = state[key].toUpperCase();
    }
  }

  function setWords(from, to, { now = false } = {}) {
    state = { from: L.cleanWord(from), to: L.cleanWord(to) };
    save();
    paintFields();
    clearTimeout(timer);
    // The first search unpacks the word list, so let a quick typist finish first.
    if (now) solve();
    else timer = setTimeout(solve, 150);
  }

  for (const key of ["from", "to"]) {
    el[key].addEventListener("input", () => {
      const clean = L.cleanWord(el[key].value);
      if (el[key].value !== clean.toUpperCase()) {
        const at = el[key].selectionStart;
        el[key].value = clean.toUpperCase();
        el[key].setSelectionRange(at, at);
      }
      setWords(key === "from" ? clean : state.from, key === "to" ? clean : state.to);
    });
  }
  el.from.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); el.to.focus(); }
  });
  el.to.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); el.to.blur(); }
  });

  el.swap.addEventListener("click", () => setWords(state.to, state.from, { now: true }));
  el.random.addEventListener("click", () => {
    const [from, to] = L.randomPair(Math.random, [state.from, state.to]);
    setWords(from, to, { now: true });
  });
  el.clear.addEventListener("click", () => {
    setWords("", "", { now: true });
    el.from.focus();
  });

  /* ---------- the ladder ---------- */

  function solve() {
    clearTimeout(timer);
    result = L.solve(state.from, state.to);
    pick = 0;
    paint();
  }

  function say(text, kind = "is-quiet") {
    el.status.hidden = !text;
    el.status.className = `ps-status status ${kind}`;
    el.status.textContent = text;
  }

  function paint() {
    const { ladders, steps, error, missing } = result;
    el.found.hidden = !ladders.length;
    if (error === "empty") say("Type two words of the same length.");
    else if (error === "length") say("Both words need the same number of letters.");
    else if (error === "none") say("No ladder joins these words.", "is-error");
    else if (!steps) say("Those are the same word.");
    else say("");
    if (!ladders.length) return;

    el.total.textContent = steps ? plural(steps, "step") : "";
    el.pager.hidden = ladders.length < 2;
    el.count.textContent = `${pick + 1} of ${ladders.length}`;

    const ladder = ladders[pick];
    const n = ladder[0].length;
    el.rungs.style.setProperty("--ps-tile", `${Math.min(40, Math.floor((330 - (n - 1) * 5) / n))}px`);
    el.rungs.replaceChildren(...ladder.map((word, r) => {
      const changed = r ? L.changes(ladder[r - 1], word)[0] : -1;
      const li = document.createElement("li");
      li.className = "rung";
      li.dataset.word = word;
      const said = document.createElement("span");
      said.className = "ps-sr-only";
      said.textContent = r ? `${word}, changing letter ${changed + 1}` : word;
      li.appendChild(said);
      const tiles = document.createElement("span");
      tiles.className = "ps-tiles";
      tiles.setAttribute("aria-hidden", "true");
      [...word].forEach((c, i) => {
        const tile = document.createElement("span");
        const end = r === 0 || r === ladder.length - 1;
        tile.className = "ps-tile " + (i === changed ? "is-suggested" : end ? "is-filled" : "");
        tile.textContent = c.toUpperCase();
        tiles.appendChild(tile);
      });
      li.appendChild(tiles);
      return li;
    }));

    el.missing.hidden = !missing.length;
    el.missing.textContent = missing.map((w) => w.toUpperCase()).join(" and ") +
      (missing.length > 1 ? " aren't" : " isn't") + " in the word list, but the ladder still works.";
  }

  function turn(by) {
    if (!result || result.ladders.length < 2) return;
    pick = (pick + by + result.ladders.length) % result.ladders.length;
    paint();
  }
  el.prev.addEventListener("click", () => turn(-1));
  el.next.addEventListener("click", () => turn(1));

  /* ---------- start ---------- */

  paintFields();
  solve();
  window.WordLadderApp = { get state() { return state; }, get result() { return result; }, get pick() { return pick; } };
})();
