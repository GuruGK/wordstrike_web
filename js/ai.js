/* =====================================================================
   WORD STRIKE — Smart AI Bot (Easy / Medium / Hard)
   Finds scattered words to strike OR drops helpful letters strategically
   ===================================================================== */

window.WordAI = (() => {
  const VOWEL_SET = new Set(['A', 'E', 'I', 'O', 'U']);

  /**
   * Decide AI's turn action.
   * Returns either:
   *   { type: 'strike', word, indices }
   *   { type: 'drop', index, letter }
   *   { type: 'pass' }
   */
  function decideMove(grid, difficulty, minLen, usedWords, allowDuplicates) {
    const excluded = allowDuplicates ? null : usedWords;
    const found = WordDict.findWordsOnGrid(grid, minLen, 40, excluded);

    const emptyCells = [];
    let vowelCount = 0;
    let filledCount = 0;
    for (let i = 0; i < grid.length; i++) {
      if (!grid[i]) emptyCells.push(i);
      else {
        filledCount++;
        if (VOWEL_SET.has(grid[i])) vowelCount++;
      }
    }

    // Should AI strike?
    if (found.length > 0) {
      if (difficulty === 'hard') {
        // Hard always strikes the longest word (unless board is very sparse and a 3-letter word isn't needed? Wait — grabbing 3+ pts immediately beats leaving it for opponent!)
        return { type: 'strike', word: found[0].word, indices: found[0].indices };
      }

      if (difficulty === 'medium') {
        // Medium strikes ~75% of the time, picks among top few words
        const mustStrike = emptyCells.length <= 2 || found[0].word.length >= 4;
        if (mustStrike || Math.random() < 0.72) {
          const pool = found.slice(0, Math.min(4, found.length));
          const pick = pool[Math.floor(Math.random() * pool.length)];
          return { type: 'strike', word: pick.word, indices: pick.indices };
        }
      }

      if (difficulty === 'easy') {
        // Chill AI occasionally misses words and prefers shorter ones
        const mustStrike = emptyCells.length === 0;
        if (mustStrike || Math.random() < 0.42) {
          const shorter = found.filter(f => f.word.length <= 4);
          const pool = shorter.length ? shorter : found;
          const pick = pool[Math.floor(Math.random() * pool.length)];
          return { type: 'strike', word: pick.word, indices: pick.indices };
        }
      }
    }

    // Otherwise drop a letter on a random empty cell
    if (emptyCells.length === 0) {
      return { type: 'pass' };
    }

    const index = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    let letter;
    const vowelRatio = filledCount > 0 ? vowelCount / filledCount : 0;

    if (difficulty === 'hard' && filledCount >= 2) {
      // Pick a letter that enables common high-value words without giving an obvious 3-letter word?
      // Actually in Word Strike, dropping a letter that completes a word lets the opponent strike it!
      // So Hard AI prefers useful letters that stay balanced (vowels if low, common consonants otherwise).
      const safeConsonants = ['R', 'S', 'T', 'L', 'N', 'C', 'M', 'P', 'D', 'B', 'G', 'H'];
      if (vowelRatio < 0.28) {
        letter = WordDict.randomVowel();
      } else {
        letter = safeConsonants[Math.floor(Math.random() * safeConsonants.length)];
      }
    } else if (vowelRatio < 0.34) {
      letter = Math.random() < 0.65 ? WordDict.randomVowel() : WordDict.randomLetter();
    } else {
      letter = WordDict.randomLetter();
    }

    return { type: 'drop', index, letter };
  }

  return { decideMove };
})();
