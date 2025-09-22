import { ParseInput, Output, TargetType, ExtractedValue, AsyncParser, normalizeInput } from "../types";
import { createGroq } from "@ai-sdk/groq";
import { generateObject } from "ai";
import { OutputSchema } from "../schemas";

const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });

const createErrorOutput = (input: ParseInput, errorMessage: string): Output => {
  const { text } = normalizeInput(input);
  return {
    text,
    target_type: 'none' as TargetType,
    bear_bull: 0,
    timeframe: { explicit: false, start: null, end: null },
    notes: [
      "Failed to parse with LLM due to technical error",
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
  console.log(`LLM Parser (${modelName}) called with input:`, { text, createdAt });

  if (!validateApiKey(process.env.GROQ_API_KEY)) {
    console.error("GROQ_API_KEY is not set. Please set the environment variable.");
    return createErrorOutput(input, "GROQ_API_KEY is not set.");
  }

  try {
    const { object: parsedOutput } = await generateObject({
      model: groq(modelName),
      schema: OutputSchema,
      prompt: `You are an expert financial analyst. Analyze the following text and extract structured information in JSON format.

Input text: "${text}"
Post created at: "${createdAt}"

Extract:
- target_type: 'target_price' | 'pct_change' | 'range' | 'ranking' | 'none'
- extracted_value: {asset, price/percentage/min/max/ranking, currency: 'USD'}
- bear_bull: -100 (very bearish) to +100 (very bullish)
- timeframe: {explicit: boolean, start: ISO date, end: ISO date}
- notes: Array of strings explaining your reasoning, assumptions, and any challenges

IMPORTANT for notes:
- Explain why you chose this target_type
- Mention any assumptions you made (e.g., "Assumed USD currency")
- Note any ambiguities or uncertainties (e.g., "Timeframe unclear, marked as non-explicit")
- Explain sentiment reasoning (e.g., "Rocket emoji indicates bullish sentiment")
- If target_type is 'none', explain why no prediction was found

Respond with ONLY valid JSON, no other text.`,
    });

    if (parsedOutput.target_type !== 'none' && !parsedOutput.extracted_value) {
      parsedOutput.extracted_value = { asset: "UNKNOWN", price: 0, currency: "USD" } as any;
    }

    parsedOutput.text = text;
    if (parsedOutput.bear_bull === undefined) parsedOutput.bear_bull = 0;

    return parsedOutput;
  } catch (error: any) {
    console.error(`Error calling Groq API with model ${modelName} or parsing response:`, error);
    return createErrorOutput(input, `Error during LLM parsing with model ${modelName}: ${error.message}`);
  }
};

const createParserRegistry = (apiKey: string | undefined, modelName: string): Record<string, AsyncParser<Output>> =>
  validateApiKey(apiKey) ? { [modelName]: parsePredictionWithLlm } : {};

export const getAllLlmParsers = async (): Promise<Record<string, AsyncParser<Output>>> => {
  const modelName = process.env.LLM_MODEL_NAME || 'llama-3.1-8b-instant';
  return createParserRegistry(process.env.GROQ_API_KEY, modelName);
};
