import http from 'http';
import app from '../server';

const PORT = 3002;

describe('Parsers — deterministic and LLM when available', () => {
  let server: http.Server;

  beforeAll(() => {
    server = app.listen(PORT);
  });

  afterAll(done => {
    server.close(done);
  });

  test('deterministic parser via explicit selection', async () => {
    const input = { text: 'BTC breaking $80,000 before end of year! 🚀', createdAt: '2025-08-25T12:00:00Z' };
    const response = await new Promise<any>((resolve, reject) => {
      const req = http.request(`http://localhost:${PORT}/parse_prediction?parser=deterministic`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }, res => {
        let data = '';
        res.on('data', c => data += c);
        res.on('end', () => resolve({ status: res.statusCode, json: JSON.parse(data) }));
      });
      req.on('error', reject);
      req.write(JSON.stringify(input));
      req.end();
    });

    expect(response.status).toBe(200);
    expect(response.json).toHaveProperty('post_text', input.text);
    expect(response.json).toHaveProperty('target_type');
    expect(response.json).toHaveProperty('timeframe');
    expect(Array.isArray(response.json.notes)).toBe(true);
  });

  const hasGroq = !!process.env.GROQ_API_KEY;
  (hasGroq ? test : test.skip)('LLM parser via explicit selection (requires GROQ_API_KEY)', async () => {
    const modelName = process.env.LLM_MODEL_NAME || 'llama-3.1-8b-instant';
    const input = { text: 'ETH to $5k this cycle! 📈', createdAt: '2025-08-25T12:00:00Z' };

    const response = await new Promise<any>((resolve, reject) => {
      const req = http.request(`http://localhost:${PORT}/parse_prediction?parser=${encodeURIComponent(modelName)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }, res => {
        let data = '';
        res.on('data', c => data += c);
        res.on('end', () => resolve({ status: res.statusCode, json: JSON.parse(data) }));
      });
      req.on('error', reject);
      req.write(JSON.stringify(input));
      req.end();
    });

    expect(response.status).toBe(200);
    expect(response.json).toHaveProperty('post_text', input.text);
    expect(response.json).toHaveProperty('target_type');
    expect(response.json).toHaveProperty('timeframe');
    expect(Array.isArray(response.json.notes)).toBe(true);
  });
});
