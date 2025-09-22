import { normalizeAsset, parseRange, parsePrice, parsePercentage, parseTimeframe, calculateSentiment } from "./extractors";
import { TokenMatch, ASSET, PRICE, RANKING } from "./patterns";
import { TargetType, ExtractedValue, Output } from "../../types";

export type AssetExtractor = (tokens: TokenMatch[]) => string[];
export type TargetClassifier = (
  tokens: TokenMatch[],
  assets: string[]
) => { type: TargetType; value: ExtractedValue; notes: string[] };
export type TimeframeParser = (
  text: string,
  createdAt: string
) => { timeframe: Output['timeframe']; notes: string[] };
export type SentimentAnalyzer = (text: string) => { score: number; notes: string[] };
export type ContextAnalyzer = (text: string) => string[];

export const extractAssets: AssetExtractor = (tokens) => {
  const assetTokens = tokens.filter((t) => ASSET.some((p) => p.kind === t.kind));
  return assetTokens.map((t) => normalizeAsset(t.text));
};

export const classifyTarget: TargetClassifier = (tokens, assets) => {
  const priceTokens = tokens.filter((t) => PRICE.some((p) => p.kind === t.kind));
  const rangeTokens = priceTokens.filter((t) => t.kind === 'range');
  const singlePriceTokens = priceTokens.filter((t) => t.kind === 'usd');
  const percentageTokens = priceTokens.filter((t) => t.kind === 'percentage');
  const rankingTokens = tokens.filter((t) => RANKING.some((p) => p.kind === t.kind));

  if (rangeTokens.length > 0 && assets.length > 0) {
    const range = parseRange(rangeTokens[0].text);
    return {
      type: 'range',
      value: { asset: assets[0], min: range.min, max: range.max, currency: 'USD' },
      notes: ['Assumed USD currency'],
    };
  }

  if (singlePriceTokens.length > 0 && assets.length > 0) {
    const price = parsePrice(singlePriceTokens[0].text);
    return {
      type: 'target_price',
      value: { asset: assets[0], price, currency: 'USD' },
      notes: ['Assumed USD currency'],
    };
  }

  if (percentageTokens.length > 0 && assets.length > 0) {
    let percentage = parsePercentage(percentageTokens[0].text);
    const percentageToken = percentageTokens[0];
    
    // Check if the percentage token itself contains bearish language
    const tokenContainsBearish = /(?:down|fall|drop|lose|losing|crash|dump)/gi.test(percentageToken.text);
    
    // Also check for separate bearish tokens before the percentage
    const bearishTokens = tokens.filter(
      (t) => (t.kind === 'bearish' || t.kind === 'very_bearish') && t.index < percentageToken.index
    );

    if ((tokenContainsBearish || bearishTokens.length > 0) && percentage > 0) {
      percentage = -percentage;
    }

    return {
      type: 'pct_change',
      value: { asset: assets[0], percentage, currency: 'USD' },
      notes: ['Assumed USD currency'],
    };
  }

  if (rankingTokens.length > 0 && assets.length > 0) {
    let ranking = 10;
    const rankingToken = rankingTokens[0];
    if (rankingToken.groups && rankingToken.groups[1]) {
      ranking = parseInt(rankingToken.groups[1]);
    }
    return {
      type: 'ranking',
      value: { asset: assets[0], ranking, currency: 'USD' },
      notes: ['Market cap ranking assumed', 'USD market cap ranking context'],
    };
  }

  return { type: 'none', value: {}, notes: [] };
};

export const parseTimeframeWithNotes: TimeframeParser = (text, createdAt) => {
  const timeframe = parseTimeframe(text, createdAt);
  const notes: string[] = [];

  if (timeframe.explicit) {
    if (text.toLowerCase().includes('end of year')) {
      notes.push('End of year converted to December 31st');
    }
    if (text.toLowerCase().includes('next month')) {
      notes.push('Next month calculated from post date');
    }
  } else if (timeframe.start && timeframe.end) {
    if (text.toLowerCase().includes('cycle')) {
      notes.push('This cycle timeframe is approximate');
    }
  } else {
    notes.push('No specific timeframe mentioned');
  }

  return { timeframe, notes };
};

export const analyzeSentiment: SentimentAnalyzer = (text) => {
  const score = calculateSentiment(text);
  const notes: string[] = [];

  if (text.includes('🚀')) {
    notes.push('Rocket emoji indicates high bullish sentiment');
  }
  if (text.includes('📉')) {
    notes.push('Bear market language indicates strong negative sentiment');
  }
  if (text.includes('🤷‍♂️')) {
    notes.push('Shrugging emoji indicates resignation/uncertainty');
  }
  if (text.includes('💎') || text.includes('🐸')) {
    notes.push('Diamond/frog emojis indicate strong bullish sentiment');
  }

  return { score, notes };
};

export const analyzeContext: ContextAnalyzer = (text) => {
  const notes: string[] = [];

  if (text.startsWith('RT @')) {
    const match = text.match(/RT @(\w+):/);
    if (match) {
      notes.push(`Retweet - original prediction by @${match[1]}`);
    }
  }

  if (text.toLowerCase().includes('consolidat')) {
    notes.push('Consolidation suggests neutral-to-slightly-bullish sentiment');
  }
  if (text.toLowerCase().includes('bear market')) {
    notes.push('Bear market language indicates strong negative sentiment');
  }
  if (text.toLowerCase().includes("don't make predictions")) {
    notes.push('General market volatility observation only', 'Slight negative sentiment due to uncertainty and anti-prediction stance');
  }

  return notes;
};
