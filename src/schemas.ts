import { z } from 'zod';

const TargetPriceSchema = z.object({
    asset: z.string(),
    price: z.number(),
    currency: z.string(),
});

const PercentageChangeSchema = z.object({
    asset: z.string(),
    percentage: z.number(),
    currency: z.string(),
});

const RangeSchema = z.object({
    asset: z.string(),
    min: z.number(),
    max: z.number(),
    currency: z.string(),
});

const RankingSchema = z.object({
    asset: z.string(),
    ranking: z.number(),
    currency: z.string(),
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
    text: z.string(),
    target_type: z.enum(['target_price', 'pct_change', 'range', 'ranking', 'none'] as const),
    extracted_value: ExtractedValueSchema.optional(),
    bear_bull: z.number(),
    timeframe: z.object({
        explicit: z.boolean(),
        start: z.string().nullable(),
        end: z.string().nullable(),
    }),
    notes: z.array(z.string()),
});

export type OutputSchemaType = z.infer<typeof OutputSchema>;
