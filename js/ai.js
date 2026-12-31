/* =====================================================================
   WORD STRIKE — Bilingual Smart AI Bot (English & Tamil)
   Supports Strike-After-Drop bonus strikes!
   ===================================================================== */

window.WordAI = (() => {
  const EN_VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);
  const TA_VOWELS = new Set(['அ', 'ஆ', 'இ', 'ஈ', 'உ', 'ஊ', 'எ', 'ஏ', 'ஐ', 'ஒ', 'ஓ']);

  function isVowel(tile, lang) {
    return lang === 'ta' ? TA_VOWELS.has(tile) : EN_VOWELS.has(tile);
  }

  /**
   * Decide AI's turn action.
   * Returns { type: 'strike', word, indices } | { type: 'drop', index, letter } | { type: 'pass' }
   */
  function decideMove(grid, difficulty, minLen, usedWords, allowDuplicates, lang = 'en') {
    const excluded = allowDuplicates ? null : usedWords;
    const found = WordDict.findWordsOnGrid(grid, minLen, 40, excluded, lang);

    const emptyCells = [];
    let vowelCount = 0;
    let filledCount = 0;
    for (let i = 0; i < grid.length; i++) {
      if (!grid[i]) emptyCells.push(i);
      else {
        filledCount++;
        if (isVowel(grid[i], lang)) vowelCount++;
      }
    }

    if (found.length > 0) {
      if (difficulty === 'hard') {
        return { type: 'strike', word: found[0].word, indices: found[0].indices };
      }
      if (difficulty === 'medium') {
        const mustStrike = emptyCells.length <= 2 || (found[0].tokens ? found[0].tokens.length : found[0].word.length) >= 4;
        if (mustStrike || Math.random() < 0.72) {
          const pool = found.slice(0, Math.min(4, found.length));
          const pick = pool[Math.floor(Math.random() * pool.length)];
          return { type: 'strike', word: pick.word, indices: pick.indices };
        }
      }
      if (difficulty === 'easy') {
        const mustStrike = emptyCells.length === 0;
        if (mustStrike || Math.random() < 0.42) {
          const shorter = found.filter(f => (f.tokens ? f.tokens.length : f.word.length) <= 4);
          const pool = shorter.length ? shorter : found;
          const pick = pool[Math.floor(Math.random() * pool.length)];
          return { type: 'strike', word: pick.word, indices: pick.indices };
        }
      }
    }

    if (emptyCells.length === 0) {
      return { type: 'pass' };
    }

    const index = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    let letter;
    const vowelRatio = filledCount > 0 ? vowelCount / filledCount : 0;

    if (lang === 'ta') {
      if (vowelRatio < 0.25 && Math.random() < 0.5) {
        letter = WordDict.randomVowel('ta');
      } else {
        letter = WordDict.randomLetter('ta');
      }
    } else if (difficulty === 'hard' && filledCount >= 2) {
      const safeConsonants = ['R', 'S', 'T', 'L', 'N', 'C', 'M', 'P', 'D', 'B', 'G', 'H'];
      letter = vowelRatio < 0.28
        ? WordDict.randomVowel('en')
        : safeConsonants[Math.floor(Math.random() * safeConsonants.length)];
    } else if (vowelRatio < 0.34) {
      letter = Math.random() < 0.65 ? WordDict.randomVowel('en') : WordDict.randomLetter('en');
    } else {
      letter = WordDict.randomLetter('en');
    }

    return { type: 'drop', index, letter };
  }

  /**
   * After AI drops a letter that formed a word, decide if it grabs the bonus strike.
   */
  function decideBonusStrike(grid, droppedIndex, difficulty, minLen, usedWords, allowDuplicates, lang = 'en') {
    const excluded = allowDuplicates ? null : usedWords;
    const found = WordDict.findWordsOnGrid(grid, minLen, 10, excluded, lang, droppedIndex);
    if (found.length === 0) return null;
    if (difficulty === 'hard') return found[0];
    if (difficulty === 'medium' && Math.random() < 0.78) return found[0];
    if (difficulty === 'easy' && Math.random() < 0.45) return found[found.length - 1];
    return null;
  }

  return { decideMove, decideBonusStrike };
})();
