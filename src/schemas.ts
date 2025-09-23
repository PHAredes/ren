import { z } from 'zod';

const AssetSchema = z.enum(['BTC', 'ETH', 'SOL', 'DOGE', 'PEPE', 'AVAX', 'ADA', 'XRP', 'LINK', 'DOT', 'MATIC', 'UNI', 'ATOM', 'ALGO', 'SHIB', 'VET'] as const);
const CurrencySchema = z.enum(['USD', 'EUR', 'BRL'] as const);

const UTCTimestampSchema = z.string().regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/,
    "Must be a valid UTC timestamp in ISO 8601 format (YYYY-MM-DDTHH:mm:ssZ or YYYY-MM-DDTHH:mm:ss.sssZ)"
);

const TargetPriceSchema = z.object({
    asset: AssetSchema,
    price: z.number().positive("Price must be positive"),
    currency: CurrencySchema,
});

const PercentageChangeSchema = z.object({
    asset: AssetSchema,
    percentage: z.number().min(-100, "Percentage cannot be less than -100%").max(10000, "Percentage cannot exceed 10000%"),
    currency: CurrencySchema,
});

const RangeSchema = z.object({
    asset: AssetSchema,
    min: z.number().positive("Min price must be positive"),
    max: z.number().positive("Max price must be positive"),
    currency: CurrencySchema,
}).refine((data: { min: number; max: number }) => data.max > data.min, {
    message: "Max price must be greater than min price",
    path: ["max"]
});

const RankingSchema = z.object({
    asset: AssetSchema,
    ranking: z.number().int().min(1, "Ranking must be at least 1").max(1000, "Ranking cannot exceed 1000"),
    currency: CurrencySchema,
});

const NoneSchema = z.object({});

const ExtractedValueSchema = z.union([
    TargetPriceSchema,
    PercentageChangeSchema,
    RangeSchema,
    RankingSchema,
    NoneSchema,
]);

export const OutputSchema = z.object({
    post_text: z.string().min(1, "Post text cannot be empty"),
    target_type: z.enum(['target_price', 'pct_change', 'range', 'ranking', 'none'] as const),
    extracted_value: ExtractedValueSchema.optional(),
    bear_bull: z.number().int().min(-100, "Bear/bull score must be between -100 and 100").max(100, "Bear/bull score must be between -100 and 100"),
    timeframe: z.object({
        explicit: z.boolean(),
        start: UTCTimestampSchema.nullable(),
        end: UTCTimestampSchema.nullable(),
    }),
    notes: z.array(z.string().min(1, "Notes cannot be empty strings")).min(0, "Notes array is required"),
});

export const DatasetEntrySchema = z.object({
    post_text: z.string().min(1, "Post text cannot be empty"),
    post_created_at: UTCTimestampSchema,
});

export const DatasetSchema = z.array(DatasetEntrySchema);

export type OutputSchemaType = z.infer<typeof OutputSchema>;
export type ParseInputSchemaType = z.infer<typeof ParseInputSchema>;
export type DatasetEntryType = z.infer<typeof DatasetEntrySchema>;
export type AssetType = z.infer<typeof AssetSchema>;
export type CurrencyType = z.infer<typeof CurrencySchema>;

export function validateParseInput(input: unknown): ParseInputSchemaType {
    return ParseInputSchema.parse(input);
}

export function validateOutput(output: unknown): OutputSchemaType {
    return OutputSchema.parse(output);
}

export function validateDataset(dataset: unknown): DatasetEntryType[] {
    return DatasetSchema.parse(dataset);
}
