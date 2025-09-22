import express from 'express';
import { parsePrediction } from './parsers/deterministic';
import { getAllLlmParsers } from './parsers/groq';
import { getAllOpenRouterParsers } from './parsers/openrouter';
import { ASSET } from './parsers/deterministic/patterns';
import { ParseInput, Output, normalizeInput } from './types';

type ParserFn = (input: ParseInput) => Promise<Output> | Output;
const registry: Record<string, ParserFn> = Object.create(null);
export function registerParser(name: string, fn: ParserFn) { registry[name] = fn; }
function getParser(name: string | undefined | null): ParserFn | null {
    if (!name) return null;
    return registry[name] || null;
}
export function listParsers(): string[] { return Object.keys(registry); }
function setParsers(map: Record<string, ParserFn>) {
    for (const [k, v] of Object.entries(map)) registry[k] = v;
}

export const setLlmParsers = (parsers: Record<string, (input: ParseInput) => Promise<Output>>) => {
    setParsers(parsers);
};

registerParser('deterministic', (input: ParseInput) => parsePrediction(input));

const app = express();
app.use(express.json());

const USE_LLM_PARSER = process.env.USE_LLM_PARSER === 'true';

const deterministicValidate = (text: string): { ok: boolean; error?: string } => {
    if (!text) return { ok: false, error: "Input text is required." };
    const detectedTickers = ASSET.filter((pattern) => pattern.regex.test(text)).map((pattern) => pattern.kind);
    if (detectedTickers.length === 0) return { ok: false, error: "Input text does not contain any standardized tickers." };
    return { ok: true };
};

function resolveParserName(req: express.Request): string {
    const queryName = (req.query.parser as string) || undefined;
    const headerName = (req.header('x-parser') as string) || undefined;
    const envPreferred = process.env.PARSER_NAME;

    const nameFromReq = queryName || headerName || envPreferred;
    if (nameFromReq && getParser(nameFromReq)) return nameFromReq;
    // Default preference: OpenRouter if registered
    const openrouterDefault = listParsers().find(n => n.startsWith('openrouter/'));
    if (openrouterDefault) return openrouterDefault;

    if (USE_LLM_PARSER) {
        const requestedModel = process.env.LLM_MODEL_NAME;
        if (requestedModel && getParser(requestedModel)) return requestedModel;
        const anyLlm = listParsers().find(n => n !== 'deterministic');
        if (anyLlm) return anyLlm;
    }
    return 'deterministic';
}

app.post('/parse_prediction', async (req: express.Request, res: express.Response) => {
    try {
        const input: ParseInput = req.body;
        const parserName = resolveParserName(req);
        if (parserName === 'deterministic') {
            try {
                const { text } = normalizeInput(input);
                const check = deterministicValidate(text);
                if (!check.ok) return res.status(400).json({ error: check.error });
            } catch (error: any) {
                return res.status(400).json({ error: error.message });
            }
        }
        const parser = getParser(parserName) || getParser('deterministic');
        if (!parser) return res.status(500).json({ error: 'No parser available' });
        if (parserName !== 'deterministic') console.log(`Using parser: ${parserName}`);
        const result = await parser(input);
        res.json(result);
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

export default app;

if (require.main === module) {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, async () => {
        console.log(`Server is running on port ${PORT}`);
        try {
            const loadedGroq = await getAllLlmParsers();
            const loadedOpenRouter = await getAllOpenRouterParsers();
            const merged = { ...loadedGroq, ...loadedOpenRouter } as Record<string, (input: ParseInput) => Promise<Output>>;
            const names = Object.keys(merged);
            if (names.length > 0) {
                setParsers(merged);
                console.log(`Registered parsers: ${listParsers().join(', ')}`);
            } else {
                console.log(`Registered parsers: ${listParsers().join(', ')}`);
                console.warn("No LLM parsers registered. Set GROQ_API_KEY or OPENROUTER_API_KEY if you want to use LLM.");
            }
        } catch (e) {
            console.warn('LLM parsers could not be loaded:', (e as any)?.message);
        }

        const customModule = process.env.CUSTOM_PARSER_MODULE;
        if (customModule) {
            try {
                console.log(`Loading CUSTOM_PARSER_MODULE: ${customModule}`);
                // eslint-disable-next-line @typescript-eslint/no-var-requires
                const mod = await import(customModule);
                if (mod) {
                    console.log(`Custom parser module loaded. Registered parsers: ${listParsers().join(', ')}`);
                }
            } catch (e: any) {
                console.warn(`Failed to load CUSTOM_PARSER_MODULE '${customModule}':`, e.message || e);
            }
        }
    });
}
