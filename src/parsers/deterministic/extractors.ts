import { extractTokens } from "./parser-utils";
import { SENTIMENT, Kind } from "./patterns";

type Asset = 'BTC' | 'ETH' | 'SOL' | 'DOGE' | 'PEPE' | 'AVAX' | 'ADA' | 'XRP' | 'LINK' | 'DOT' | 'MATIC' | 'UNI' | 'ATOM' | 'ALGO' | 'SHIB' | 'VET';

const assetMap: ReadonlyArray<[RegExp, Asset]> = [
  [/\b(BITCOIN|BTC)\b/i, 'BTC'],
  [/\b(ETHEREUM|ETH)\b/i, 'ETH'],
  [/\b(SOLANA|SOL)\b/i, 'SOL'],
  [/\b(DOGECOIN|DOGE)\b/i, 'DOGE'],
  [/\bPEPE\b/i, 'PEPE'],
  [/\b(AVALANCHE|AVAX)\b/i, 'AVAX'],
  [/\b(CARDANO|ADA)\b/i, 'ADA'],
  [/\b(RIPPLE|XRP)\b/i, 'XRP'],
  [/\b(CHAINLINK|LINK)\b/i, 'LINK'],
  [/\b(POLKADOT|DOT)\b/i, 'DOT'],
  [/\b(POLYGON|MATIC)\b/i, 'MATIC'],
  [/\b(UNISWAP|UNI)\b/i, 'UNI'],
  [/\b(COSMOS|ATOM)\b/i, 'ATOM'],
  [/\b(ALGORAND|ALGO)\b/i, 'ALGO'],
  [/\b(SHIBA|SHIB)\b/i, 'SHIB'],
  [/\b(VECHAIN|VET)\b/i, 'VET'],
] as const;

export const normalizeAsset = (text: string): string => {
  const upper = text.toUpperCase();
  const match = assetMap.find(([regex]) => regex.test(upper));
  return match ? match[1] : upper;
};

const parseNumeric = (text: string): number => parseFloat(text.replace(/[^\d.-]/g, ''));

const applyMultiplier = (value: number, text: string): number =>
  text.toLowerCase().endsWith('k') ? value * 1000 : value;

export const parsePrice = (text: string): number => {
  const cleaned = text.replace(/[$,]/g, '');
  const base = parseNumeric(cleaned);
  return applyMultiplier(base, cleaned);
};

export const parsePercentage = (text: string): number =>
  parseNumeric(text.replace('%', ''));

const ensureCurrencySymbol = (text: string): string =>
  text.includes('$') ? text : '$' + text;

const splitRange = (text: string): [string, string] => {
  const parts = text.split(/[-–—]/).map(p => p.trim());
  return [parts[0], ensureCurrencySymbol(parts[1])];
};

export const parseRange = (text: string): { readonly min: number; readonly max: number } => {
  const [minText, maxText] = splitRange(text);
  return {
    min: parsePrice(minText),
    max: parsePrice(maxText)
  } as const;
};

type TimeframeResult = {
  readonly start: string | null;
  readonly end: string | null;
  readonly explicit: boolean;
};

type TimeframePattern = {
  readonly regex: RegExp;
  readonly handler: (postDate: Date, createdAt: string) => TimeframeResult;
};

const endOfYear = (postDate: Date, createdAt: string): TimeframeResult => ({
  start: createdAt,
  end: new Date(Date.UTC(postDate.getUTCFullYear(), 11, 31, 23, 59, 59)).toISOString(),
  explicit: true
});

const nextMonth = (postDate: Date, createdAt: string): TimeframeResult => {
  const endDate = new Date(postDate);
  endDate.setUTCMonth(endDate.getUTCMonth() + 1);
  endDate.setUTCDate(endDate.getUTCDate() - 1);
  endDate.setUTCHours(23, 59, 59, 999);
  return {
    start: createdAt,
    end: endDate.toISOString().replace('.999Z', '.000Z'),
    explicit: true
  };
};

const nextYear = (postDate: Date, createdAt: string): TimeframeResult => ({
  start: createdAt,
  end: new Date(Date.UTC(postDate.getUTCFullYear() + 1, 11, 31, 23, 59, 59)).toISOString(),
  explicit: true
});

const summer = (postDate: Date, createdAt: string): TimeframeResult => {
  const year = postDate.getUTCFullYear();
  const summerEnd = new Date(Date.UTC(year, 8, 21, 23, 59, 59)); // Sept 21
  return {
    start: createdAt,
    end: summerEnd.toISOString(),
    explicit: true
  };
};

const thiscycle = (postDate: Date, createdAt: string): TimeframeResult => {
  const year = postDate.getUTCFullYear();
  const cycleEnd = new Date(Date.UTC(year + 2, 11, 31, 23, 59, 59)); // 2 years from now
  return {
    start: createdAt,
    end: cycleEnd.toISOString(),
    explicit: false
  };
};

const quarter = (postDate: Date, createdAt: string): TimeframeResult => {
  // Q3 is July-September, but this is approximate/vague
  return {
    start: null,
    end: null,
    explicit: false
  };
};

const timeframePatterns: ReadonlyArray<TimeframePattern> = [
  { regex: /\b(?:end of (?:the )?year|EOY|year.?end)\b/gi, handler: endOfYear },
  { regex: /\b(?:next month|month ahead)\b/gi, handler: nextMonth },
  { regex: /\bQ[1-4]\s*\d{4}|\bQ[1-4]\b/gi, handler: quarter },
  { regex: /\b(?:next year|\d{4})\b/gi, handler: nextYear },
  { regex: /\b(?:summer|by summer)\b/gi, handler: summer },
  { regex: /\b(?:this cycle|cycle|bull run)\b/gi, handler: thiscycle },
] as const;

const noTimeframe: TimeframeResult = { start: null, end: null, explicit: false };

export const parseTimeframe = (text: string, createdAt: string): TimeframeResult => {
  const postDate = new Date(createdAt);
  const match = timeframePatterns.find(({ regex }) => regex.test(text));
  return match ? match.handler(postDate, createdAt) : noTimeframe;
};

type SentimentScore = number;

const sentimentWeights: Record<Kind, SentimentScore> = {
  'very_bullish': 25,
  'bullish': 15,
  'bullish_emoji': 15,
  'very_bearish': -25,
  'bearish': -15,
  'neutral': 0,
  // Asset kinds default to 0
  'btc': 0, 'eth': 0, 'sol': 0, 'doge': 0, 'pepe': 0, 'avax': 0,
  'ada': 0, 'xrp': 0, 'link': 0, 'dot': 0, 'matic': 0, 'uni': 0, 'atom': 0, 'algo': 0, 'shib': 0, 'vet': 0,
  // Price kinds default to 0
  'usd': 0, 'range': 0, 'percentage': 0,
  // Date kinds default to 0
  'end_of_year': 0, 'next_month': 0, 'this_cycle': 0, 'quarter': 0, 'next_year': 0, 'summer': 0, 'winter': 0, 'spring': 0, 'halving': 0,
  // Ranking kinds default to 0
  'top_ranking': 0, 'position': 0, 'rank_number': 0
} as const;

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

const sumSentimentScores = (tokens: ReadonlyArray<{ kind: Kind }>): number =>
  tokens.reduce((sum, token) => sum + (sentimentWeights[token.kind] || 0), 0);

export const calculateSentiment = (text: string): number => {
  const tokens = extractTokens(SENTIMENT, text);
  const rawScore = sumSentimentScores(tokens);
  return clamp(rawScore, -100, 100);
};

export const parseTimeframeWith = (createdAt: string) => (text: string) => parseTimeframe(text, createdAt);
