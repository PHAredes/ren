import { ParseInput, Output, TargetType, ExtractedValue, AsyncParser, normalizeInput } from "../types";

const OPENROUTER_URL = process.env.OPENROUTER_API_BASE || "https://openrouter.ai/api/v1/chat/completions";

const buildPrompt = (text: string, createdAt: string): string =>
  `You are an expert financial analyst. Analyze the following text and extract structured information in JSON format.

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
- If you encounter parsing difficulties, explain what made it challenging

Respond with ONLY valid JSON, no other text.`;

export const parsePredictionWithOpenRouter = async (input: ParseInput): Promise<Output> => {
  const { text, createdAt } = normalizeInput(input);
  const apiKey = process.env.OPENROUTER_API_KEY;
  const modelName = process.env.OPENROUTER_MODEL || "openrouter/auto";

  if (!apiKey) {
    return {
      post_text: text,
      target_type: 'none' as TargetType,
      bear_bull: 0,
      timeframe: { explicit: false, start: null, end: null },
      notes: ["OPENROUTER_API_KEY is not set."],
      extracted_value: {} as ExtractedValue,
    };
  }

  try {
    const messages = [
      { role: "system", content: "You are a helpful assistant that returns strict JSON only." },
      { role: "user", content: buildPrompt(text, createdAt) },
    ];

    const res = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
        "HTTP-Referer": process.env.OPENROUTER_SITE || "http://localhost",
        "X-Title": process.env.OPENROUTER_TITLE || "rev-crypto-parser",
      },
      body: JSON.stringify({
        model: modelName,
        messages,
        temperature: 0,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`OpenRouter HTTP ${res.status} ${res.statusText}: ${text}`);
    }

    const data = await res.json();
    const content: string = data?.choices?.[0]?.message?.content || "";

    const jsonText = content.trim().replace(/^```(json)?/i, "").replace(/```\s*$/i, "");
    const parsed = JSON.parse(jsonText);

    const out: Output = {
      post_text: text,
      target_type: (parsed.target_type ?? 'none') as TargetType,
      extracted_value: parsed.extracted_value ?? ({} as ExtractedValue),
      bear_bull: typeof parsed.bear_bull === 'number' ? parsed.bear_bull : 0,
      timeframe: parsed.timeframe ?? { explicit: false, start: null, end: null },
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
    };

    if (out.target_type !== 'none' && !out.extracted_value) {
      out.extracted_value = { asset: "UNKNOWN", price: 0, currency: "USD" } as any;
    }

    return out;
  } catch (error: any) {
    return {
      post_text: text,
      target_type: 'none' as TargetType,
      bear_bull: 0,
      timeframe: { explicit: false, start: null, end: null },
      notes: [
        "Failed to parse with LLM due to technical error",
        `Model: ${process.env.OPENROUTER_MODEL || 'openrouter/auto'}`,
        `Error: ${error?.message || error}`,
        "Consider using deterministic parser as fallback"
      ],
      extracted_value: {} as ExtractedValue,
    };
  }
};

export async function getAllOpenRouterParsers(): Promise<Record<string, (input: ParseInput) => Promise<Output>>> {
  const parsers: Record<string, (input: ParseInput) => Promise<Output>> = {};
  if (process.env.OPENROUTER_API_KEY) {
    const modelName = process.env.OPENROUTER_MODEL || 'openrouter/auto';
    parsers[modelName] = parsePredictionWithOpenRouter;
  }
  return parsers;
}
