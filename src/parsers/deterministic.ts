import { extractTokens } from "./deterministic/parser-utils";
import { Pattern, TokenMatch, ASSET, PRICE, DATE, RANKING, SENTIMENT } from "./deterministic/patterns";
import { AssetExtractor, TargetClassifier, TimeframeParser, SentimentAnalyzer, ContextAnalyzer, extractAssets, classifyTarget, parseTimeframeWithNotes, analyzeSentiment, analyzeContext } from "./deterministic/rules";
import { ParseInput, Output, Parser, normalizeInput } from "../types";

export type ParseDependencies = {
  readonly tokenExtractor: (patterns: ReadonlyArray<Pattern>, text: string) => TokenMatch[];
  readonly assetExtractor: AssetExtractor;
  readonly targetClassifier: TargetClassifier;
  readonly timeframeParser: TimeframeParser;
  readonly sentimentAnalyzer: SentimentAnalyzer;
  readonly contextAnalyzer: ContextAnalyzer;
};

const getAllPatterns = (): ReadonlyArray<Pattern> => [
  ...ASSET,
  ...PRICE, 
  ...DATE,
  ...RANKING,
  ...SENTIMENT,
].sort((a, b) => b.priority - a.priority);

const mergeNotes = (...noteArrays: string[][]): string[] => 
  [...new Set(noteArrays.flat())].sort();

const createOutput = (
  text: string,
  targetType: Output['target_type'],
  extractedValue: Output['extracted_value'],
  bearBull: number,
  timeframe: Output['timeframe'],
  notes: string[]
): Output => {
  const base: Output = {
    post_text: text,
    target_type: targetType,
    bear_bull: bearBull,
    timeframe,
    notes,
  };
  
  return targetType !== 'none' 
    ? { ...base, extracted_value: extractedValue }
    : base;
};

export const createParser = (deps: ParseDependencies): Parser<Output> => (input: ParseInput): Output => {
  const { text, createdAt } = normalizeInput(input);
  const allPatterns = getAllPatterns();
  
  const tokens = deps.tokenExtractor(allPatterns, text);
  const assets = deps.assetExtractor(tokens);
  const { type: targetType, value: extractedValue, notes: targetNotes } = deps.targetClassifier(tokens, assets);
  const { timeframe, notes: timeNotes } = deps.timeframeParser(text, createdAt);
  const { score: sentimentScore, notes: sentimentNotes } = deps.sentimentAnalyzer(text);
  const contextNotes = deps.contextAnalyzer(text);
  
  const allNotes = mergeNotes(targetNotes, timeNotes, sentimentNotes, contextNotes);
  
  return createOutput(text, targetType, extractedValue, sentimentScore, timeframe, allNotes);
};

export const parsePrediction: Parser<Output> = createParser({
  tokenExtractor: extractTokens,
  assetExtractor: extractAssets,
  targetClassifier: classifyTarget,
  timeframeParser: parseTimeframeWithNotes,
  sentimentAnalyzer: analyzeSentiment,
  contextAnalyzer: analyzeContext,
});

export default { parsePrediction, createParser };
