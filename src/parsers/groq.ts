import { ParseInput, Output, TargetType, ExtractedValue, AsyncParser, normalizeInput } from "../types";
import { createGroq } from "@ai-sdk/groq";
import { generateObject } from "ai";
import { OutputSchema } from "../schemas";

const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });

const createErrorOutput = (input: ParseInput, errorMessage: string): Output => {
  const { text } = normalizeInput(input);
  return {
    post_text: text,
    target_type: 'none' as TargetType,
    bear_bull: 0,
    timeframe: { explicit: false, start: null, end: null },
    notes: [
      "Failed to parse with LLM duem to technical error",
      errorMessage,
      "Consider using deterministic parser as fallback"
    ],
    extracted_value: {} as ExtractedValue,
  };
};

const validateApiKey = (apiKey: string | undefined): apiKey is string => 
  Boolean(apiKey);

export const parsePredictionWithLlm: AsyncParser<Output> = async (input: ParseInput): Promise<Output> => {
  const { text, createdAt } = normalizeInput(input);
  const modelName = process.env.LLM_MODEL_NAME || "llama-3.1-8b-instant";

  if (!validateApiKey(process.env.GROQ_API_KEY)) {
    return createErrorOutput(input, "GROQ_API_KEY is not set.");
  }

  try {
    const response = await generateObject({
      model: groq(modelName),
      schema: OutputSchema as any,
      prompt: `You are an expert financial analyst. Analyze the following text and extract structured information.\n\nInput text: "${text}"\nPost created at: "${createdAt}"\n\nExtract:\n1. target_type: One of "target_price", "pct_change", "range", "ranking", "none"\n2. extracted_value: Based on target_type\n3. bear_bull: Sentiment score from -100 (very bearish) to +100 (very bullish)\n4. timeframe: { explicit: boolean, start: ISO string or null, end: ISO string or null }\n5. notes: Array of strings explaining your reasoning\n\nRules:\n- For target_price: Extract asset, price, currency\n- For pct_change: Extract asset, percentage, currency  \n- For range: Extract asset, min, max, currency\n- For ranking: Extract asset, ranking, currency\n- For none: No extracted_value needed\n- Convert relative times to UTC timestamps\n- Explain sentiment reasoning (e.g., "Rocket emoji indicates bullish sentiment")\n- If target_type is 'none', explain why no prediction was found\n\nRespond with ONLY valid JSON, no other text.`,
    });

    if (parsedOutput.target_type !== 'none' && !parsedOutput.extracted_value) {
      parsedOutput.extracted_value = { asset: "UNKNOWN", price: 0, currency: "USD" } as any;
    }

    parsedOutput.post_text = text;
    if (parsedOutput.bear_bull === undefined) parsedOutput.bear_bull = 0;

    return parsedOutput;
  } catch (error: any) {
    return createErrorOutput(input, `Error during LLM parsing with model ${modelName}: ${error.message}`);
  }
};

const createParserRegistry = (apiKey: string | undefined, modelName: string): Record<string, AsyncParser<Output>> =>
  validateApiKey(apiKey) ? { [modelName]: parsePredictionWithLlm } : {};

export const getAllLlmParsers = async (): Promise<Record<string, AsyncParser<Output>>> => {
  const modelName = process.env.LLM_MODEL_NAME || 'llama-3.1-8b-instant';
  return createParserRegistry(process.env.GROQ_API_KEY, modelName);
};
