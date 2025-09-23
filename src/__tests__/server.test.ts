import http from 'http';
import app from '../server';
import { Output, ParseInput } from '../types';
import { getAllLlmParsers } from '../parsers/groq';
import { setLlmParsers } from '../server';

const PORT = 3001;

describe('POST /parse_prediction', () => {
    let server: http.Server;

    beforeAll(async () => {
        process.env.GROQ_API_KEY = process.env.GROQ_API_KEY;
        process.env.USE_LLM_PARSER = 'true';
        process.env.LLM_MODEL_NAME = 'llama-3.1-8b-instant';

        const loadedParsers = await getAllLlmParsers();
        setLlmParsers(loadedParsers);

        server = app.listen(PORT, () => {
        });
    });

    afterAll(done => {
        delete process.env.GROQ_API_KEY;
        delete process.env.USE_LLM_PARSER;
        delete process.env.LLM_MODEL_NAME;

        server.close(() => {
            done();
        });
    });

    test('should return parsed prediction for valid input with standardized ticker using LLM', async () => {
        const input = {
            text: "BTC breaking $80,000 before end of year! 🚀",
            createdAt: "2025-08-25T12:00:00Z"
        };

        const response = await new Promise<any>((resolve, reject) => {
            const req = http.request(`http://localhost:${PORT}/parse_prediction`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
            }, res => {
                let data = '';
                res.on('data', chunk => {
                    data += chunk;
                });
                res.on('end', () => {
                    resolve({ statusCode: res.statusCode, data: JSON.parse(data) });
                });
            });

            req.on('error', reject);
            req.write(JSON.stringify(input));
            req.end();
        });

        expect(response.statusCode).toBe(200);
        expect(response.data).toHaveProperty('post_text', input.text);
        expect(response.data).toHaveProperty('target_type');
        expect(typeof response.data.target_type).toBe('string');
        expect(response.data).toHaveProperty('extracted_value');
        expect(typeof response.data.extracted_value.asset).toBe('string');
        expect(typeof response.data.extracted_value.currency).toBe('string');
        expect(response.data.bear_bull).toBeDefined();
        expect(typeof response.data.bear_bull).toBe('number');
        expect(response.data.bear_bull).toBeGreaterThanOrEqual(-100);
        expect(response.data.bear_bull).toBeLessThanOrEqual(100);
        expect(typeof response.data.timeframe.explicit).toBe('boolean');
        expect(Array.isArray(response.data.notes)).toBe(true);
    });

    test('should return 400 for input without standardized ticker', async () => {
        const input = {
            text: "This is a general market commentary without any specific ticker.",
            createdAt: "2025-08-25T12:00:00Z"
        };

        const response = await new Promise<any>((resolve, reject) => {
            const req = http.request(`http://localhost:${PORT}/parse_prediction`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
            }, res => {
                let data = '';
                res.on('data', chunk => {
                    data += chunk;
                });
                res.on('end', () => {
                    resolve({ statusCode: res.statusCode, data: JSON.parse(data) });
                });
            });

            req.on('error', reject);
            req.write(JSON.stringify(input));
            req.end();
        });

        expect(response.statusCode).toBe(400);
        expect(response.data).toEqual({ error: "Input text does not contain any standardized tickers." });
    });

    test('should return 400 for empty input text', async () => {
        const input = {
            text: "",
            createdAt: "2025-08-25T12:00:00Z"
        };

        const response = await new Promise<any>((resolve, reject) => {
            const req = http.request(`http://localhost:${PORT}/parse_prediction`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
            }, res => {
                let data = '';
                res.on('data', chunk => {
                    data += chunk;
                });
                res.on('end', () => {
                    resolve({ statusCode: res.statusCode, data: JSON.parse(data) });
                });
            });

            req.on('error', reject);
            req.write(JSON.stringify(input));
            req.end();
        });

        expect(response.statusCode).toBe(400);
        expect(response.data).toEqual({
            error: 'Invalid input format',
            details: [
                {
                    code: 'too_small',
                    exact: false,
                    inclusive: true,
                    message: 'Text cannot be empty',
                    minimum: 1,
                    path: ['text'],
                    type: 'string'
                }
            ]
        });
    });


});




