import { parsePrediction } from "../parsers/deterministic";
import { Output, ParseInput } from "../types";

describe('CryptoPredictionParser', () => {
    describe('Target Price Predictions', () => {
        test('should parse BTC target price with end of year timeframe', () => {
            const input: ParseInput = {
                post_text: "BTC breaking $80,000 before end of year! 🚀",
                createdAt: "2025-08-25T12:00:00Z"
            };

            const expected: Output = {
                post_text: "BTC breaking $80,000 before end of year! 🚀",
                target_type: "target_price",
                extracted_value: {
                    asset: "BTC",
                    price: 80000,
                    currency: "USD"
                },
                timeframe: {
                    explicit: true,
                    start: "2025-08-25T12:00:00Z",
                    end: "2025-12-31T23:59:59.000Z"
                },
                bear_bull: 40,
                notes: [
                    "Assumed USD currency",
                    "End of year converted to December 31st",
                    "Rocket emoji indicates high bullish sentiment"
                ]
            };

            const result = parsePrediction(input);

            expect(result.notes.sort()).toEqual(expected.notes.sort());
            expect(result.bear_bull).toBeGreaterThanOrEqual(-100);
            expect(result.bear_bull).toBeLessThanOrEqual(100);
            expect(result.bear_bull).toBeGreaterThan(0);
            expect(result.target_type).toEqual(expected.target_type);
            expect(result.extracted_value).toEqual(expected.extracted_value);
            expect(result.timeframe).toEqual(expected.timeframe);
            expect(result.post_text).toEqual(expected.post_text);
        });

        test('should parse ETH target price with k suffix', () => {
            const input: ParseInput = {
                post_text: "ETH to $5k this cycle! 📈",
                createdAt: "2025-08-25T12:00:00Z"
            };

            const expected: Output = {
                post_text: "ETH to $5k this cycle! 📈",
                target_type: "target_price",
                extracted_value: {
                    asset: "ETH",
                    price: 5000,
                    currency: "USD"
                },
                timeframe: {
                    explicit: false,
                    start: "2025-08-25T12:00:00Z",
                    end: "2027-12-31T23:59:59.000Z"
                },
                bear_bull: 15,
                notes: [
                    "Assumed USD currency",
                    "This cycle timeframe is approximate"
                ]
            };

            const result = parsePrediction(input);
            expect(result.notes.sort()).toEqual(expected.notes.sort());
            expect(result.bear_bull).toBeGreaterThanOrEqual(-100);
            expect(result.bear_bull).toBeLessThanOrEqual(100);
            expect(result.bear_bull).toBeGreaterThan(0);
            expect(result.target_type).toEqual(expected.target_type);
            expect(result.extracted_value).toEqual(expected.extracted_value);
            expect(result.timeframe).toEqual(expected.timeframe);
            expect(result.post_text).toEqual(expected.post_text);
        });
    });

    describe('Percentage Change Predictions', () => {
        test('should parse SOL percentage drop with retweet attribution', () => {
            const input: ParseInput = {
                post_text: "RT @sol_predictions: SOL down 40% from here, bear market incoming 📉",
                createdAt: "2025-08-25T12:00:00Z"
            };

            const expected: Output = {
                post_text: "RT @sol_predictions: SOL down 40% from here, bear market incoming 📉",
                target_type: "pct_change",
                extracted_value: {
                    asset: "SOL",
                    percentage: -40,
                    currency: "USD"
                },
                timeframe: {
                    explicit: false,
                    start: null,
                    end: null
                },
                bear_bull: -40,
                notes: [
                    "Assumed USD currency",
                    "Retweet - original prediction by @sol_predictions",
                    "No specific timeframe mentioned",
                    "Bear market language indicates strong negative sentiment"
                ]
            };

            const result = parsePrediction(input);
            expect(result.notes.sort()).toEqual(expected.notes.sort());
            expect(result.bear_bull).toBeGreaterThanOrEqual(-100);
            expect(result.bear_bull).toBeLessThanOrEqual(100);
            expect(result.bear_bull).toBeLessThan(0);
            expect(result.target_type).toEqual(expected.target_type);
            expect(result.extracted_value).toEqual(expected.extracted_value);
            expect(result.timeframe).toEqual(expected.timeframe);
            expect(result.post_text).toEqual(expected.post_text);
        });

        test('should parse positive percentage change', () => {
            const input: ParseInput = {
                post_text: "DOGE up 150% incoming! 🚀🌙",
                createdAt: "2025-08-25T12:00:00Z"
            };

            const expected: Output = {
                post_text: "DOGE up 150% incoming! 🚀🌙",
                target_type: "pct_change",
                extracted_value: {
                    asset: "DOGE",
                    percentage: 150,
                    currency: "USD"
                },
                timeframe: {
                    explicit: false,
                    start: null,
                    end: null
                },
                bear_bull: 65,
                notes: [
                    "Assumed USD currency",
                    "No specific timeframe mentioned",
                    "Rocket emoji indicates high bullish sentiment"
                ]
            };

            const result = parsePrediction(input);
            expect(result.notes.sort()).toEqual(expected.notes.sort());
            expect(result.bear_bull).toBeGreaterThanOrEqual(-100);
            expect(result.bear_bull).toBeLessThanOrEqual(100);
            expect(result.bear_bull).toBeGreaterThan(0);
            expect(result.target_type).toEqual(expected.target_type);
            expect(result.extracted_value).toEqual(expected.extracted_value);
            expect(result.timeframe).toEqual(expected.timeframe);
            expect(result.post_text).toEqual(expected.post_text);
        });
    });

    describe('Range Predictions', () => {
        test('should parse ETH consolidation range with next month timeframe', () => {
            const input: ParseInput = {
                post_text: "ETH consolidating between $3,200-$3,800 next month. Chart analysis attached 📊",
                createdAt: "2025-08-25T12:00:00Z"
            };

            const expected: Output = {
                post_text: "ETH consolidating between $3,200-$3,800 next month. Chart analysis attached 📊",
                target_type: "range",
                extracted_value: {
                    asset: "ETH",
                    min: 3200,
                    max: 3800,
                    currency: "USD"
                },
                timeframe: {
                    explicit: true,
                    start: "2025-08-25T12:00:00Z",
                    end: "2025-09-24T23:59:59.000Z"
                },
                bear_bull: 0,
                notes: [
                    "Assumed USD currency",
                    "Next month calculated from post date",
                    "Consolidation suggests neutral-to-slightly-bullish sentiment"
                ]
            };

            const result = parsePrediction(input);
            expect(result.notes.sort()).toEqual(expected.notes.sort());
            expect(result.bear_bull).toBeGreaterThanOrEqual(-100);
            expect(result.bear_bull).toBeLessThanOrEqual(100);
            expect(result.bear_bull).toBe(0);
            expect(result.target_type).toEqual(expected.target_type);
            expect(result.extracted_value).toEqual(expected.extracted_value);
            expect(result.timeframe).toEqual(expected.timeframe);
            expect(result.post_text).toEqual(expected.post_text);
        });

        test('should parse BTC range with k suffix', () => {
            const input: ParseInput = {
                post_text: "BTC range bound $40k-$60k for now",
                createdAt: "2025-08-25T12:00:00Z"
            };

            const expected: Output = {
                post_text: "BTC range bound $40k-$60k for now",
                target_type: "range",
                extracted_value: {
                    asset: "BTC",
                    min: 40000,
                    max: 60000,
                    currency: "USD"
                },
                timeframe: {
                    explicit: false,
                    start: null,
                    end: null
                },
                bear_bull: 0,
                notes: [
                    "Assumed USD currency",
                    "No specific timeframe mentioned"
                ]
            };
            const result = parsePrediction(input);
            expect(result.notes.sort()).toEqual(expected.notes.sort());
            expect(result.bear_bull).toBeGreaterThanOrEqual(-100);
            expect(result.bear_bull).toBeLessThanOrEqual(100);
            expect(result.bear_bull).toBe(0);
            expect(result.target_type).toEqual(expected.target_type);
            expect(result.extracted_value).toEqual(expected.extracted_value);
            expect(result.timeframe).toEqual(expected.timeframe);
            expect(result.post_text).toEqual(expected.post_text);
        });

        test('should handle negative percentage correctly', () => {
            const input: ParseInput = {
                post_text: "ETH down -25% incoming, bear market confirmed ",
                createdAt: "2025-08-25T12:00:00Z"
            };

            const result = parsePrediction(input);
            expect(result.target_type).toBe("pct_change");
            expect((result.extracted_value as any)?.percentage).toBe(-25);
            expect(result.bear_bull).toBeGreaterThanOrEqual(-100);
            expect(result.bear_bull).toBeLessThanOrEqual(100);
            expect(result.bear_bull).toBeLessThan(0);

        });
    });

    describe('Sentiment Analysis', () => {
        test('should calculate very bullish sentiment with multiple indicators', () => {
            const input: ParseInput = {
                post_text: "BTC MOON TIME! 🚀🌙💎 Breaking $100k this bull run!",
                createdAt: "2025-08-25T12:00:00Z"
            };

            const result = parsePrediction(input);
            expect(result.bear_bull).toBeGreaterThanOrEqual(-100);
            expect(result.bear_bull).toBeLessThanOrEqual(100);
            expect(result.bear_bull).toBeGreaterThan(0);
            expect(result.notes).toContain("Rocket emoji indicates high bullish sentiment");
        });

        test('should calculate very bearish sentiment with crash indicators', () => {
            const input: ParseInput = {
                post_text: "BTC crash incoming! Bear market confirmed, going to $20k 📉💥",
                createdAt: "2025-08-25T12:00:00Z"
            };

            const result = parsePrediction(input);
            expect(result.bear_bull).toBeGreaterThanOrEqual(-100);
            expect(result.bear_bull).toBeLessThanOrEqual(100);
            expect(result.bear_bull).toBeLessThan(0);
            expect(result.notes).toContain("Bear market language indicates strong negative sentiment");
        });
    });

    describe('Timeframe Parsing', () => {
        test('should parse Q3 timeframe', () => {
            const input: ParseInput = {
                post_text: "BTC to $80k by Q3 2025 🚀",
                createdAt: "2025-01-15T12:00:00Z"
            };

            const result = parsePrediction(input);
            expect(result.timeframe.explicit).toBe(false);
        });

        test('should handle vague timeframes', () => {
            const input: ParseInput = {
                post_text: "ETH pump soon! 🚀",
                createdAt: "2025-08-25T12:00:00Z"
            };

            const result = parsePrediction(input);
            expect(result.timeframe.explicit).toBe(false);
            expect(result.timeframe.start).toBeNull();
            expect(result.timeframe.end).toBeNull();
        });
    });
});;