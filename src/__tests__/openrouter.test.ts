import http from 'http';
import app from '../server';
import { getAllOpenRouterParsers } from '../parsers/openrouter';
import { setLlmParsers } from '../server';

const PORT = 3003;

const hasOpenRouter = !!process.env.OPENROUTER_API_KEY;

(hasOpenRouter ? describe : describe.skip)('POST /parse_prediction (OpenRouter)', () => {
  let server: http.Server;

  beforeAll(async () => {
    process.env.OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'openrouter/auto';

    const loadedParsers = await getAllOpenRouterParsers();
    setLlmParsers(loadedParsers);

    server = app.listen(PORT, () => {
      console.log(`OpenRouter test server running on port ${PORT}`);
    });
  });

  afterAll(done => {
    delete process.env.OPENROUTER_MODEL;

    server.close(() => {
      console.log('OpenRouter test server closed');
      done();
    });
  });

  test('explicit OpenRouter parser selection returns parsed prediction', async () => {
    const modelName = process.env.OPENROUTER_MODEL || 'openrouter/auto';
    const input = {
      text: "BTC breaking $80,000 before end of year! 🚀",
      createdAt: "2025-08-25T12:00:00Z",
    };

    const response = await new Promise<any>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Request timeout after 15 seconds'));
      }, 15000);
      
      const req = http.request(`http://localhost:${PORT}/parse_prediction?parser=${encodeURIComponent(modelName)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        },
        res => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            clearTimeout(timeout);
            try {
              resolve({ statusCode: res.statusCode, data: JSON.parse(data) });
            } catch (e) {
              reject(new Error(`Failed to parse response: ${data}`));
            }
          });
        });
      req.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
      req.write(JSON.stringify(input));
      req.end();
    });

    expect(response.statusCode).toBe(200);
    expect(response.data).toHaveProperty('text', input.text);
    expect(response.data).toHaveProperty('target_type');
    expect(response.data).toHaveProperty('timeframe');
    expect(Array.isArray(response.data.notes)).toBe(true);
  }, 20000);

  test('default selection prefers OpenRouter when available (no ticker should still parse)', async () => {
    const input = {
      text: "This is a general market commentary without any specific ticker.",
      createdAt: "2025-08-25T12:00:00Z",
    };

    const response = await new Promise<any>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Request timeout after 15 seconds'));
      }, 15000);
      
      const req = http.request(`http://localhost:${PORT}/parse_prediction`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        },
        res => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            clearTimeout(timeout);
            try {
              resolve({ statusCode: res.statusCode, data: JSON.parse(data) });
            } catch (e) {
              reject(new Error(`Failed to parse response: ${data}`));
            }
          });
        });
      req.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
      req.write(JSON.stringify(input));
      req.end();
    });

    expect(response.statusCode).toBe(200);
    expect(response.data).toHaveProperty('text', input.text);
    expect(response.data).toHaveProperty('target_type');
  }, 20000);
});
