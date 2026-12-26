# Word Ladder

Get from one word to another, changing one letter at a time: alone, or as a duel against MinnieMax or a friend.

1. Go here: https://bracketdash.github.io/word-ladder/
2. There's a pair of words waiting. Type your next word and tap **Add**: it has to be a real word, one letter from the last. Once you're a letter away from the end, it joins up by itself, and it says whether there was a shorter way.
3. Stuck? *Show one word* gives the next word on a shortest way from where you are. **Solve** shows the whole ladder, and the arrows step through others just as short, in case your game doesn't allow one of the words.
4. **Auto** keeps adding words by itself. Turn on *Auto goes on to another puzzle* to keep it going, and use the arrow at the top right to speed it up.
5. Turn off *Show hints* to play without any of that. Auto is still there for watching.
6. To use two words of your own, pick **Set up** and type them (the arrows button swaps them round). Then pick **Play**, or tap **Solve** for the shortest ladder.

## A duel

Pick who it's against under *Play against*. The two of you take turns adding a word to the same ladder, with one more rule: a letter can't come back to a place it's already been, so look up that column first. Land on the last word and you win. You also win if the other player has no word to add. That makes the words beside the last one dangerous to step on.

The best word shows under the ladder unless hints are off, and *Add the best word* plays it. You can choose how hard MinnieMax thinks and who goes first, and **Auto** has it play both sides.

Undo goes back a word (in a duel, to your last turn), *Start over* clears the ladder, and *New puzzle* picks two everyday words of 4 or 5 letters that a ladder of 4 to 6 steps joins. The game is saved in your browser.

## Words

Words come from the ENABLE word-game list (about 173,000 words, no names), which comes with AnnaGram. A start or end word that isn't in the list still works: the ladder steps off it straight onto real words. Rude words never turn up in a random pair or on the way, and a duel doesn't take them, but you can still type one as an end.

## How it works

The words of each length are grouped by pattern (`c?t` holds cat, cot and cut), so the words one letter away from any word are a few lookups. The search spreads out from the start word one step at a time until it reaches the end word, then back from the end, which gives the fewest steps and every word that lies on a ladder that short.

Many ladders are usually that short, and some use words nobody says. Each word has a cost from how often it's used (from a list of the 46,000 most used words), and a ladder is only as good as its rarest word, so the ladders come out ordered by their rarest word, then by all their words together. That's why "ape" to "man" goes through APT, OPT, OAT and MAT rather than TYE and TAE.

In a duel, [MinnieMax](https://bracketdash.github.io/minnie-max/) looks ahead through the words each player could add. The rule about letters is there so that a duel ends: without it, four-letter words have so many neighbors that one could go on for hundreds of turns. With it, most take 10 to 25. Until MinnieMax can see the end, it likes to have more safe words to choose from than the other player, a safe word being one that isn't a letter from the end. It only says that someone can force a win once it has followed every line to the end.

## Built with

[Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the Auto button, the help window and the light / dark / system switch. Its utils plugin saves the game with its Undo steps and picks a random pair, and [AnnaGram](https://bracketdash.github.io/anna-gram/), a word library that plugs into Playset, brings the ENABLE list, the `common` list of the most used words and the word costs. MinnieMax plays the duel. All of it loads from jsDelivr, and the switch for how fast Auto goes comes from [Hatchlings](https://github.com/bracketdash/hatchlings), so the folder is just the page, `app.js` (the page's code), `ladder.js` (the rules and the search) and `styles.css`. Open `index.html` straight from disk, or see it live.

Tests: `npm install`, then `npm test`. `tests/ladder.test.js` checks the ladders against a plain search that tries every letter in every place, that each is real words one letter apart, the order, words that don't connect or aren't in the list, random pairs, and the duel: its rules, and MinnieMax's answers near the end of one against a plain full search. `tests/page.test.js` checks that `index.html` asks for the newest copy of each file. Run `npm run stamp` after changing one, so nobody's browser mixes the new page with an old file it had saved.
