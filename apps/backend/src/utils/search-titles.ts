const MAX_WORDS = 8;

/** Lowercase words without accents. Keeps the vowel signs of Bangla. */
const toWords = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

/** Typing mistakes allowed in a word. Short words would match almost anything. */
const allowedMistakes = (word: string) => (word.length < 4 ? 0 : word.length < 7 ? 1 : 2);

/**
 * The fewest mistakes that turn `typed` into the start of `word`: a missing, extra or wrong
 * letter, or two swapped ones. Only the start, because the shopper may still be typing.
 */
const countMistakes = (typed: string, word: string) => {
  let beforePrevious: number[] = [];
  let previous = Array.from({ length: word.length + 1 }, (_, column) => column);

  for (let row = 1; row <= typed.length; row++) {
    const current = [row];
    for (let column = 1; column <= word.length; column++) {
      const isSame = typed[row - 1] === word[column - 1];
      let mistakes = Math.min(
        previous[column] + 1,
        current[column - 1] + 1,
        previous[column - 1] + (isSame ? 0 : 1)
      );
      const isSwapped =
        row > 1 &&
        column > 1 &&
        typed[row - 1] === word[column - 2] &&
        typed[row - 2] === word[column - 1];
      if (isSwapped) mistakes = Math.min(mistakes, beforePrevious[column - 2] + 1);
      current.push(mistakes);
    }
    beforePrevious = previous;
    previous = current;
  }
  return Math.min(...previous);
};

type Scorer = (typed: string, word: string) => number;

/** Lower is better. Infinity is no match. */
const scoreExact: Scorer = (typed, word) => {
  if (word === typed) return 0;
  if (word.startsWith(typed)) return 1;
  return typed.length >= 3 && word.includes(typed) ? 2 : Infinity;
};

const scoreWithMistakes: Scorer = (typed, word) => {
  const exact = scoreExact(typed, word);
  if (exact < Infinity) return exact;
  const allowed = allowedMistakes(typed);
  const mistakes = allowed ? countMistakes(typed, word) : Infinity;
  return mistakes <= allowed ? 2 + mistakes : Infinity;
};

/**
 * The items whose title contains every typed word, best match first. Spelling mistakes only
 * count when nothing matches without them.
 */
export const searchTitles = <T extends { title: string }>(items: T[], query: string): T[] => {
  const typedWords = [...new Set(toWords(query))].slice(0, MAX_WORDS);
  if (!typedWords.length) return [];
  const candidates = items.map((item) => ({ item, words: toWords(item.title) }));

  const search = (score: Scorer) =>
    candidates
      .map(({ item, words }) => ({
        item,
        score: typedWords.reduce(
          (sum, typed) => sum + Math.min(...words.map((word) => score(typed, word))),
          0
        ),
      }))
      .filter(({ score }) => score < Infinity)
      .sort((a, b) => a.score - b.score)
      .map(({ item }) => item);

  const exact = search(scoreExact);
  return exact.length ? exact : search(scoreWithMistakes);
};
