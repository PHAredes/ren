import { ParseResult, Pattern, TokenMatch } from "./patterns";

const tryMatch = (pattern: Pattern) => (text: string): TokenMatch | null => {
  pattern.regex.lastIndex = 0;
  const match = pattern.regex.exec(text);
  return match ? {
    kind: pattern.kind,
    text: match[0],
    index: match.index,
    groups: match,
  } : null;
};

const selectBest = (a: TokenMatch | null, b: TokenMatch | null): TokenMatch | null =>
  !b ? a
  : !a ? b
  : b.index < a.index || (b.index === a.index && b.text.length > a.text.length) ? b
  : a;

const matchTokenWith = (patterns: ReadonlyArray<Pattern>) => (text: string): ParseResult => {
  const bestMatch = patterns
    .map(tryMatch)
    .map(f => f(text))
    .reduce(selectBest, null);

  return bestMatch?.index === 0
    ? { type: 'match', token: bestMatch } as const
    : { type: 'nomatch', char: text[0] } as const;
};

export const matchToken = (patterns: ReadonlyArray<Pattern>, text: string): ParseResult =>
  matchTokenWith(patterns)(text);

const extractTokensWith = (patterns: ReadonlyArray<Pattern>) => {
  const matcher = matchTokenWith(patterns);
  
  const extract = (text: string, offset: number = 0): TokenMatch[] => {
    if (text.length === 0) return [];
    
    const result = matcher(text);
    
    return result.type === 'match'
      ? [{ ...result.token, index: result.token.index + offset }, 
         ...extract(text.slice(result.token.text.length), offset + result.token.text.length)]
      : extract(text.slice(1), offset + 1);
  };
  
  return extract;
};

export const extractTokens = (patterns: ReadonlyArray<Pattern>, text: string): TokenMatch[] =>
  extractTokensWith(patterns)(text);
