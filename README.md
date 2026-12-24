# Word Ladder Solver

Finds the shortest word ladder between two words, changing one letter at a time, made of the most everyday words.

1. Go here: https://bracketdash.github.io/word-ladder/
2. Type the word to start from and the word to end on. They need the same number of letters.
3. See the ladder: each rung is a real word, with the letter that changed marked.
4. If a word on it isn't allowed in your game, the arrows step through the other ladders of the same length.

The arrows button between the words swaps them round. **Random pair** picks two everyday words of 4 or 5 letters that a ladder of 4 to 6 steps joins. The words are saved in your browser.

## Words

Words come from the ENABLE word-game list (about 173,000 words, no names), which comes with AnnaGram. A start or end word that isn't in the list still works: the ladder steps off it straight onto real words. Rude words never turn up in a random pair or on the way, but you can still type one as an end.

## How it works

The words of each length are grouped by pattern (`c?t` holds cat, cot and cut), so the words one letter away from any word are a few lookups. The search spreads out from the start word one step at a time until it reaches the end word, then back from the end, which gives the fewest steps and every word that lies on a ladder that short.

Many ladders are usually that short, and some use words nobody says. Each word has a cost from how often it's used (from a list of the 46,000 most used words), and a ladder is only as good as its rarest word, so the ladders come out ordered by their rarest word, then by all their words together. That's why "ape" to "man" goes through APT, OPT, OAT and MAT rather than TYE and TAE.

## Built with

[Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the help window and the light / dark / system switch. Its utils plugin saves the words and picks a random pair, and [AnnaGram](https://bracketdash.github.io/anna-gram/), a word library that plugs into Playset, brings the ENABLE list, the `common` list of the most used words and the word costs. All of it loads from jsDelivr, so the folder is just the page, `app.js` (the page's code), `ladder.js` (the search) and `styles.css`. Open `index.html` straight from disk, or see it live.

Tests: `npm install`, then `npm test`. `tests/ladder.test.js` checks the ladders against a plain search that tries every letter in every place, that each is real words one letter apart, the order, words that don't connect or aren't in the list, and random pairs. `tests/page.test.js` checks that `index.html` asks for the newest copy of each file. Run `npm run stamp` after changing one, so nobody's browser mixes the new page with an old file it had saved.
