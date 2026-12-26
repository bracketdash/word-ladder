/* Word Ladder: the page. The rules and the search live in ladder.js. */
(() => {
  "use strict";
  const L = window.WordLadder;
  const STORAGE_KEY = "wordladder";
  const HISTORY_LIMIT = 200;

  const $ = (id) => document.getElementById(id);
  const el = { from: $("from"), to: $("to"), next: $("next"), rungs: $("rungs"), total: $("total"), note: $("note"), pager: $("pager") };
  const engine = new MinnieMax({ ...L.duelRules, initialState: { words: ["cat"], to: "dog" } }); // for a duel

  const saved = Playset.store.read(STORAGE_KEY) || {};
  let state = L.normalize(saved.state);
  let history = Playset.store.history(HISTORY_LIMIT, saved.history, L.normalize);
  let hints = saved.hints !== false; // Solve, the next word, and how many steps are left
  let again = saved.again === true;  // Auto goes on to another puzzle
  let level = ["low", "medium", "high"].includes(saved.level) ? saved.level : "medium"; // how hard MinnieMax thinks in a duel
  let setup = saved.setup === true;  // choosing the two words, rather than playing
  let shown = null;                  // after Solve: { base, ladders, pick }, the shortest ways on from the first `base` rungs
  let words = "", trouble = false;   // the line under the ladder
  const ways = new Map();            // what L.solve said, by pair

  const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
  const last = () => state.rungs[state.rungs.length - 1] || state.from;
  const done = () => !!state.to && last() === state.to;
  const save = () => Playset.store.write(STORAGE_KEY, { state, history: history.list, hints, again, setup, level }, { shrink: () => history.halve() });

  /** The shortest ladders from one word to the other. */
  function way(from, to) {
    const key = `${from} ${to}`;
    if (!ways.has(key)) {
      if (ways.size > 50) ways.clear();
      ways.set(key, L.solve(from, to));
    }
    return ways.get(key);
  }
  /** What's wrong with the two words, or "". */
  function wrong() {
    const { error, steps } = way(state.from, state.to);
    return error === "empty" ? "Type two words of the same length." : error === "length" ? "Both words need the same number of letters."
      : error === "none" ? "No ladder joins these words." : !steps ? "Those are the same word." : "";
  }

  /** A change that Undo takes back. Who's playing stays as it is, unless it says. */
  function change(next) {
    history.push(state);
    state = L.normalize({ vs: state.vs, first: state.first, ...next });
    forget();
    shown = null;
    words = "";
    trouble = false;
  }

  /* ---------- a duel ----------
     The same ladder, with two players taking turns to add a word. */

  const line = () => [state.from, ...state.rungs];
  const turn = () => state.rungs.length % 2;            // 0 for whoever goes first
  const isMinnie = (who) => state.vs === 1 && who === (state.first ? 0 : 1);
  const nameOf = (who) => (state.vs === 2 ? `Player ${who + 1}` : isMinnie(who) ? "MinnieMax" : "You");
  const duelOver = () => !L.duelMoves(line(), state.to).length;
  const over = () => (state.vs ? !wrong() && duelOver() : done());

  let scored = null;   // MinnieMax's view of each word that could come next, best first
  let asked = 0;       // so an answer for a ladder that's changed is never used
  let thinking = false, soon = 0;

  /** The ladder has changed: whatever MinnieMax was working out was for the old one. */
  function forget() {
    scored = null;
    thinking = false;
    asked++;
    clearTimeout(soon);
  }

  /** Have MinnieMax look ahead from here, then go on. */
  async function look(effort, then) {
    const mine = ++asked;
    thinking = true;
    engine.effort = effort;
    const moves = await engine.getScoredMoves({ words: line(), to: state.to }, turn() + 1);
    if (mine !== asked) return;
    thinking = false;
    scored = moves;
    then();
  }

  /** In a duel, get MinnieMax going: to choose its own word, or to say which is best for you. */
  function goOn() {
    if (!state.vs || setup || auto.on || wrong() || duelOver() || thinking || scored) return;
    if (isMinnie(turn())) {
      const began = performance.now();
      look(level, () => {
        soon = setTimeout(() => { add(scored[0].move); render(); keepInView(); }, Math.max(0, 700 - (performance.now() - began)));
      });
    } else if (hints) look(level, render);
  }

  /** Keep the next word's box on the screen as the ladder grows, for someone typing in it. */
  const keepInView = () => { if (document.activeElement === document.body || document.activeElement === el.next) $("form").scrollIntoView({ block: "nearest" }); };

  /** What to say under the ladder in a duel. */
  function duelWords() {
    const who = turn(), other = nameOf(1 - who), me = nameOf(who);
    if (duelOver()) {
      const won = other === "You" ? "you win!" : `${other} wins.`;
      return last() === state.to ? `${other} landed on ${state.to.toUpperCase()}: ${won}` : `${me === "You" ? "You have" : `${me} has`} no word to add: ${won}`;
    }
    if (isMinnie(who)) return "MinnieMax is choosing a word…";
    if (!hints) return "Add a word. A letter can't come back to a place it's been, so look up the column.";
    if (!scored) return "Thinking…";
    const best = scored[0], word = best.move.toUpperCase(), { outcome } = MinnieMax.readScore(best, L.WIN);
    if (outcome === "win") return `${me} can force a win: add ${word}.`;
    if (outcome === "lose") return `${other} can force a win from here. ${word} holds out longest.`;
    return `Best word, looking ${best.depth === 1 ? "1 word" : `${best.depth} words`} ahead: ${word}.`;
  }

  /* ---------- the page ---------- */

  function rung(word, before, how, who = "") {
    const li = document.createElement("li");
    li.className = "rung" + (how ? " " + how : "");
    li.dataset.word = word;
    const at = before ? L.changes(before, word)[0] : -1;
    const said = document.createElement("span");
    said.className = "ps-sr-only";
    said.textContent = before ? `${word}, changing letter ${at + 1}` : word;
    const tiles = document.createElement("span");
    tiles.className = "ps-tiles";
    tiles.setAttribute("aria-hidden", "true");
    [...word].forEach((c, i) => {
      const tile = document.createElement("span");
      tile.className = "ps-tile " + (i === at ? "is-suggested" : word === state.from || word === state.to ? "is-filled" : "");
      tile.textContent = c.toUpperCase();
      tiles.appendChild(tile);
    });
    if (who) {
      const name = document.createElement("span");
      name.className = "who";
      name.textContent = who;
      li.append(name);
    }
    li.append(said, tiles);
    return li;
  }

  function render() {
    const bad = wrong(), ended = !bad && over(), duel = !!state.vs, n = state.from.length;
    el.rungs.hidden = !!bad;
    el.rungs.style.setProperty("--ps-tile", `${Math.min(40, Math.floor((330 - (n - 1) * 5) / Math.max(1, n)))}px`);
    if (!bad) {
      const list = [rung(state.from)];
      state.rungs.forEach((w, i) => list.push(rung(w, i ? state.rungs[i - 1] : state.from, state.by[i] ? "is-found" : "", duel && n < 9 ? nameOf(i % 2) : "")));
      if (last() !== state.to) {
        const gap = document.createElement("li");
        gap.className = "rung is-gap";
        gap.setAttribute("aria-hidden", "true");
        gap.textContent = "⋮";
        list.push(gap, rung(state.to));
      }
      el.rungs.replaceChildren(...list);
    }

    const best = bad ? 0 : way(state.from, state.to).steps, left = bad || ended || duel ? 0 : way(last(), state.to).steps;
    const steps = plural(state.rungs.length, "step");
    el.total.textContent = bad ? "" : duel && !setup ? (ended ? `Over in ${plural(state.rungs.length, "word")}` : `${nameOf(turn()) === "You" ? "Your" : `${nameOf(turn())}'s`} turn${hints && !isMinnie(turn()) ? `, ${plural(L.duelMoves(line(), state.to).length, "word")} to choose from` : ""}`) : ended ? steps : hints && !setup ? `${state.rungs.length ? `${steps} so far, ` : ""}${left} to go at best` : state.rungs.length ? `${steps} so far` : "";
    let text = words;
    if (!text && bad) text = bad;
    if (!text && !bad && !setup && duel) text = duelWords();
    if (!text && ended && !duel) {
      const { length } = state.rungs;
      text = state.by.includes(1) ? (length === best ? "Solved, in as few steps as can be." : `Solved. The shortest way takes ${best}.`)
        : length === best ? "You solved it, in as few steps as can be!" : `You solved it! The shortest way takes ${best}.`;
    }
    const missing = bad ? [] : way(state.from, state.to).missing;
    if (!text && setup && missing.length) text = `${missing.map((w) => w.toUpperCase()).join(" and ")} ${missing.length > 1 ? "aren't" : "isn't"} in the word list, but the ladder still works.`;
    if (!text) text = setup ? "Ready. Pick Play to work it out, or tap Solve." : "Change one letter to make another word.";
    el.note.textContent = text;
    el.note.classList.toggle("is-error", trouble);
    el.note.setAttribute("aria-live", auto.on ? "off" : "polite");

    el.pager.hidden = !shown || shown.ladders.length < 2;
    if (shown) $("count").textContent = `${shown.pick + 1} of ${shown.ladders.length}`;

    document.querySelectorAll("[data-for]").forEach((x) => { x.hidden = x.dataset.for !== (setup ? "setup" : "play"); });
    $("modes").querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-checked", String((b.dataset.mode === "setup") === setup)));
    for (const key of ["from", "to"]) if (L.cleanWord(el[key].value) !== state[key]) el[key].value = state[key].toUpperCase();
    el.next.maxLength = n || L.MAX;
    el.next.readOnly = $("add").disabled = !!bad || ended || isMinnie(turn());
    el.next.placeholder = isMinnie(turn()) && !ended && !bad ? "MinnieMax's turn" : "Next word";
    $("solve").hidden = !setup && (!hints || duel);
    $("step").hidden = !hints || (setup && duel);
    $("step").textContent = duel ? "Add the best word" : "Show one word";
    $("solve").disabled = !!bad || (!setup && ended) || (ended && !duel);
    $("step").disabled = !!bad || ended || (duel && (isMinnie(turn()) || !scored));
    $("vs").value = String(state.vs);
    $("level").value = level;
    $("first").checked = state.first;
    $("level-row").hidden = !duel;
    $("first-row").hidden = state.vs !== 1;
    $("hints").checked = hints;
    $("again").checked = again;
    $("undo").disabled = !history.canUndo();
    $("clear").textContent = setup ? "Clear" : "Start over";
    $("clear").disabled = setup ? !state.from && !state.to : !state.rungs.length;
    if (!auto.on || ended) save(); // (it saves when it stops, too)
    goOn();
  }

  /* ---------- playing ---------- */

  /** Add a word, and, playing alone, the last one too when it's only a letter away. */
  function add(word, by = 0) {
    const rungs = [...state.rungs, word], whose = [...state.by, by];
    if (!state.vs && word !== state.to && L.changes(word, state.to).length === 1) { rungs.push(state.to); whose.push(by); }
    change({ ...state, rungs, by: whose });
  }

  $("form").addEventListener("submit", (e) => {
    e.preventDefault();
    auto.stop();
    const word = L.cleanWord(el.next.value);
    if (!word || el.next.readOnly) return;
    const why = state.vs ? L.duelProblem(line(), word, state.to) : L.problem(last(), word, state.to) || (word === state.from || state.rungs.includes(word) ? `${word.toUpperCase()} is already on your ladder. Undo goes back to it.` : "");
    words = why;
    trouble = !!why;
    if (!why) { add(word); el.next.value = ""; }
    else el.next.select();
    render();
    keepInView();
  });
  el.next.addEventListener("input", () => { if (words) { words = ""; trouble = false; render(); } });

  function another() {
    const [from, to] = L.randomPair(Math.random, [state.from, state.to], !!state.vs);
    change({ from, to });
    setup = false;
    el.next.value = "";
    render();
  }

  /** The next word on a shortest way from here. */
  function step() {
    if (state.vs) {
      setup = false;
      if (scored && !duelOver()) add(scored[0].move);
      return render();
    }
    const { ladders } = way(last(), state.to);
    setup = false;
    if (ladders.length) add(ladders[0][1], 1);
    return render();
  }

  /** Show the shortest way on from here, one of several when there are more. */
  function show(base, ladders, pick) {
    const rest = ladders[pick].slice(1);
    state = L.normalize({ ...state, rungs: [...state.rungs.slice(0, base), ...rest], by: [...state.by.slice(0, base), ...rest.map(() => 1)] });
    shown = { base, ladders, pick };
    render();
  }
  $("solve").addEventListener("click", () => {
    auto.stop();
    // (A duel's ladder goes, and it's just you again: this is the shortest way.)
    const { ladders } = way(state.vs ? state.from : last(), state.to), base = state.vs ? 0 : state.rungs.length;
    if (!ladders.length) return;
    setup = false;
    change(state.vs ? { from: state.from, to: state.to, vs: 0 } : state);
    show(base, ladders, 0);
  });
  const page = (by) => { if (shown) show(shown.base, shown.ladders, (shown.pick + by + shown.ladders.length) % shown.ladders.length); };
  $("prev").addEventListener("click", () => page(-1));
  $("after").addEventListener("click", () => page(1));

  const auto = Playset.autoplay($("auto"), {
    rate: () => window.AnimationSpeed?.rate() ?? 1,
    step() {
      if (wrong() || over()) return undefined;
      if (state.vs && !scored) { // MinnieMax plays both sides
        if (!thinking) look(level, render);
        return 60;
      }
      step();
      return over() ? undefined : state.vs ? 1100 : 900;
    },
    again: () => again && over(),
    restart: another,
    pause: 3000,
    onChange(on) {
      if (on) { forget(); setup = false; }
      if (on && (wrong() || over())) another();
      else render();
    },
  });

  $("step").addEventListener("click", () => { auto.stop(); step(); });
  $("random").addEventListener("click", () => {
    const on = auto.on;
    auto.stop();
    another();
    if (on) auto.start();
  });

  /* ---------- the two words ---------- */

  let timer = 0;
  function setWords(from, to) {
    if (L.cleanWord(from) === state.from && L.cleanWord(to) === state.to) return;
    change({ from, to });
    clearTimeout(timer);
    timer = setTimeout(render, 150); // (let a quick typist finish first)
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
    el[key].addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      if (key === "from") el.to.focus();
      else el.to.blur();
    });
  }
  $("swap").addEventListener("click", () => setWords(state.to, state.from));

  /* ---------- the controls ---------- */

  $("modes").addEventListener("click", (e) => {
    const b = e.target.closest("[data-mode]");
    if (!b || (b.dataset.mode === "setup") === setup) return;
    auto.stop();
    setup = !setup;
    words = "";
    render();
  });
  $("undo").addEventListener("click", () => {
    if (!history.canUndo()) return;
    auto.stop();
    do state = history.undo(); while (isMinnie(turn()) && state.rungs.length && history.canUndo()); // back to your own turn
    forget();
    shown = null;
    words = "";
    trouble = false;
    render();
  });
  $("clear").addEventListener("click", () => {
    auto.stop();
    change(setup ? {} : { from: state.from, to: state.to });
    render();
    if (setup) el.from.focus();
  });
  $("vs").addEventListener("change", (e) => {
    auto.stop();
    change({ from: state.from, to: state.to, vs: +e.target.value }); // a new game with the same two words
    render();
  });
  $("level").addEventListener("change", (e) => { level = e.target.value; forget(); render(); });
  $("first").addEventListener("change", (e) => {
    auto.stop();
    change({ from: state.from, to: state.to, first: e.target.checked });
    render();
  });
  $("hints").addEventListener("change", (e) => { hints = e.target.checked; render(); });
  $("again").addEventListener("change", (e) => { again = e.target.checked; save(); });
  addEventListener("pagehide", save);

  /* ---------- start ---------- */

  if (!setup && (!state.from || wrong())) { // there's always one to play
    const [from, to] = L.randomPair();
    state = L.normalize({ from, to });
  }
  render();
  window.WordLadderApp = { get state() { return state; }, get shown() { return shown; }, get over() { return over(); }, get scored() { return scored; }, way, auto };
})();
