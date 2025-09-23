export type Asset = 'BTC' | 'ETH' | 'SOL' | 'DOGE' | 'PEPE' | 'AVAX' | 'ADA' | 'XRP' | 'LINK' | 'DOT' | 'MATIC' | 'UNI' | 'ATOM' | 'ALGO' | 'SHIB' | 'VET';
export type Currency = 'USD' | 'EUR' | 'BRL';

export type TargetPrice = {
    readonly asset: Asset;
    readonly price: number;
    readonly currency: Currency;
};

export type PercentageChange = {
    readonly asset: Asset;
    readonly percentage: number;
    readonly currency: Currency;
};

export type Range = {
    readonly asset: Asset;
    readonly min: number;
    readonly max: number;
    readonly currency: Currency;
};

export type Ranking = {
    readonly asset: Asset;
    readonly ranking: number;
    readonly currency: Currency;
};

export type None = {};

export type TargetType = 'target_price' | 'pct_change' | 'range' | 'ranking' | 'none';

export type ExtractedValue = TargetPrice | PercentageChange | Range | Ranking | None;

export type TaggedExtractedValue = 
    | { type: 'target_price'; value: TargetPrice }
    | { type: 'pct_change'; value: PercentageChange }
    | { type: 'range'; value: Range }
    | { type: 'ranking'; value: Ranking }
    | { type: 'none'; value: None };

export type Timeframe = {
    readonly explicit: boolean;
    readonly start: string | null;
    readonly end: string | null;
};

export type Output = {
    post_text: string;
    target_type: TargetType;
    extracted_value?: ExtractedValue;
    bear_bull: number;
    timeframe: Timeframe;
    notes: string[];
};

export type ParseInput = {
    readonly text?: string;
    readonly createdAt?: string;
    readonly post_text?: string;
    readonly post_created_at?: string;
};

export type Parser<T> = (input: ParseInput) => T;
export type AsyncParser<T> = (input: ParseInput) => Promise<T>;

export type ParseResult<T> = 
    | { readonly success: true; readonly data: T }
    | { readonly success: false; readonly error: string };

export function normalizeInput(input: ParseInput): { text: string; createdAt: string } {
    const text = input.text || input.post_text;
    const createdAt = input.createdAt || input.post_created_at;
    
    if (!text || !createdAt) {
        throw new Error('Missing required fields: text/post_text and createdAt/post_created_at');
    }
    
    return { text, createdAt };
}
