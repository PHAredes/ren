export type Kind = 
  | 'btc' | 'eth' | 'sol' | 'doge' | 'pepe' | 'avax' | 'ada' | 'xrp' | 'link' | 'dot' | 'matic' | 'uni' | 'atom' | 'algo' | 'shib' | 'vet'
  | 'usd' | 'range' | 'percentage'
  | 'end_of_year' | 'next_month' | 'this_cycle' | 'quarter' | 'next_year' | 'summer' | 'winter' | 'spring' | 'halving'
  | 'top_ranking' | 'position' | 'rank_number'
  | 'very_bullish' | 'bullish' | 'bullish_emoji' | 'very_bearish' | 'bearish' | 'neutral';

export type Pattern = {
  readonly kind: Kind;
  readonly regex: RegExp;
  readonly priority: number;
};

export type TokenMatch = {
  readonly kind: Kind;
  readonly text: string;
  readonly index: number;
  readonly groups?: RegExpExecArray;
};

export type ParseResult =
  | { readonly type: 'match'; readonly token: TokenMatch }
  | { readonly type: 'nomatch'; readonly char: string };

export const ASSET: Pattern[] = [
  { kind: 'btc', regex: /\b(BTC|Bitcoin)\b/gi, priority: 10 },
  { kind: 'eth', regex: /\b(ETH|Ethereum)\b/gi, priority: 10 },
  { kind: 'sol', regex: /\b(SOL|Solana)\b/gi, priority: 10 },
  { kind: 'doge', regex: /\b(DOGE|Dogecoin)\b/gi, priority: 10 },
  { kind: 'pepe', regex: /\b(PEPE)\b/gi, priority: 10 },
  { kind: 'avax', regex: /\b(AVAX|Avalanche)\b/gi, priority: 10 },
  { kind: 'ada', regex: /\b(ADA|Cardano)\b/gi, priority: 10 },
  { kind: 'xrp', regex: /\b(XRP|Ripple)\b/gi, priority: 10 },
  { kind: 'link', regex: /\b(LINK|Chainlink)\b/gi, priority: 10 },
  { kind: 'dot', regex: /\b(DOT|Polkadot)\b/gi, priority: 10 },
  { kind: 'matic', regex: /\b(MATIC|Polygon)\b/gi, priority: 10 },
  { kind: 'uni', regex: /\b(UNI|Uniswap)\b/gi, priority: 10 },
  { kind: 'atom', regex: /\b(ATOM|Cosmos)\b/gi, priority: 10 },
  { kind: 'algo', regex: /\b(ALGO|Algorand)\b/gi, priority: 10 },
  { kind: 'shib', regex: /\b(SHIB|Shiba)\b/gi, priority: 10 },
  { kind: 'vet', regex: /\b(VET|VeChain)\b/gi, priority: 10 },
];

export const PRICE: Pattern[] = [
  { kind: 'range', regex: /\$[\d,]+(?:\.[\d]+)?[kK]?\s*[-–—]\s*\$?[\d,]+(?:\.[\d]+)?[kK]?/g, priority: 20 },
  { kind: 'usd', regex: /\$[\d,]+(?:\.[\d]+)?[kK]?/g, priority: 15 },
  { kind: 'percentage', regex: /(?:up|down|gain|lose|pump|dump|crash)\s*[-+]?\d+(?:\.\d+)?%/gi, priority: 18 },
  { kind: 'percentage', regex: /[-+]?\d+(?:\.\d+)?%/g, priority: 15 },
];

export const DATE: Pattern[] = [
  { kind: 'end_of_year', regex: /\b(?:end of (?:the )?year|EOY|year.?end)\b/gi, priority: 15 },
  { kind: 'next_month', regex: /\b(?:next month|month ahead)\b/gi, priority: 15 },
  { kind: 'quarter', regex: /\bQ[1-4]\s*\d{4}|\bQ[1-4]\b/gi, priority: 12 },
  { kind: 'next_year', regex: /\b(?:next year|\d{4})\b/gi, priority: 12 },
  { kind: 'summer', regex: /\b(?:summer|by summer)\b/gi, priority: 10 },
  { kind: 'winter', regex: /\b(?:winter)\b/gi, priority: 10 },
  { kind: 'spring', regex: /\b(?:spring)\b/gi, priority: 10 },
  { kind: 'halving', regex: /\b(?:halving|next halving)\b/gi, priority: 12 },
  { kind: 'this_cycle', regex: /\b(?:this cycle|cycle|bull run|bear market)\b/gi, priority: 10 },
];

export const RANKING: Pattern[] = [
  { kind: 'top_ranking', regex: /\btop\s*(\d+)\b/gi, priority: 15 },
  { kind: 'position', regex: /\b(\d+)(?:st|nd|rd|th)\s*(?:place|position)\b/gi, priority: 15 },
  { kind: 'rank_number', regex: /\brank\s*#?(\d+)\b/gi, priority: 15 },
  { kind: 'rank_number', regex: /\b#(\d+)\s*(?:globally|by market cap)\b/gi, priority: 15 },
];

export const SENTIMENT: Pattern[] = [
  { kind: 'very_bullish', regex: /🚀|🌙|💎|hodl|moon|exploding|inevitable/gi, priority: 5 },
  { kind: 'bullish', regex: /\b(?:bull|bullish|up|rise|pump|breakout|break|breaking|hit|hitting|reach|regain|momentum|doubles)\b/gi, priority: 3 },
  { kind: 'bullish_emoji', regex: /📈/gi, priority: 3 },
  { kind: 'very_bearish', regex: /📉|💥|crash|dump|dead|worthless|zero|bleeding|disaster/gi, priority: 5 },
  { kind: 'bearish', regex: /\b(?:bear(?! market)|bearish|down|fall|drop|lose|losing|fail|failing|trapped|stuck)\b/gi, priority: 3 },
  { kind: 'neutral', regex: /\b(?:consolidat|stable|sideways|crab|range|between)\b/gi, priority: 2 },
];
