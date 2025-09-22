import { parsePrediction } from "../src/parsers/deterministic";
import { parsePredictionWithLlm } from "../src/parsers/groq";
import { Output, ParseInput } from "../src/types";
import { performance } from "perf_hooks";
import fs from "fs";


// Add human sentiment scores for Spearman correlation evaluation
const labeled: Array<{
  input: ParseInput;
  expected: Partial<Output> & { target_type: Output["target_type"] };
  humanSentiment?: number; // Human-judged sentiment score for correlation
}> = [
  {
    input: { text: "BTC breaking $80,000 before end of year! 🚀", createdAt: "2025-08-25T12:00:00Z" },
    expected: {
      target_type: "target_price",
      extracted_value: { asset: "BTC", price: 80000, currency: "USD" },
      timeframe: { explicit: true, start: "2025-08-25T12:00:00Z", end: "2025-12-31T23:59:59.000Z" },
    },
    humanSentiment: 75,
  },
  {
    input: { text: "ETH to $5k this cycle! 📈", createdAt: "2025-08-25T12:00:00Z" },
    expected: {
      target_type: "target_price",
      extracted_value: { asset: "ETH", price: 5000, currency: "USD" },
      timeframe: { explicit: false, start: null, end: null },
    },
    humanSentiment: 60,
  },
  {
    input: { text: "RT @sol_predictions: SOL down 40% from here, bear market incoming 📉", createdAt: "2025-08-25T12:00:00Z" },
    expected: {
      target_type: "pct_change",
      extracted_value: { asset: "SOL", percentage: -40, currency: "USD" },
      timeframe: { explicit: false, start: null, end: null },
    },
    humanSentiment: -70,
  },
  {
    input: { text: "DOGE up 150% incoming! 🚀🌙", createdAt: "2025-08-25T12:00:00Z" },
    expected: {
      target_type: "pct_change",
      extracted_value: { asset: "DOGE", percentage: 150, currency: "USD" },
      timeframe: { explicit: false, start: null, end: null },
    },
    humanSentiment: 80,
  },
  {
    input: { text: "ETH consolidating between $3,200-$3,800 next month. Chart analysis attached 📊", createdAt: "2025-08-25T12:00:00Z" },
    expected: {
      target_type: "range",
      extracted_value: { asset: "ETH", min: 3200, max: 3800, currency: "USD" },
      timeframe: { explicit: true, start: "2025-08-25T12:00:00Z", end: "2025-09-24T23:59:59.000Z" },
    },
  },
  {
    input: { text: "BTC range bound $40k-$60k for now", createdAt: "2025-08-25T12:00:00Z" },
    expected: {
      target_type: "range",
      extracted_value: { asset: "BTC", min: 40000, max: 60000, currency: "USD" },
      timeframe: { explicit: false, start: null, end: null },
    },
  },
  {
    input: { text: "Disagree with this take. PEPE will crack top 10 by market cap this cycle, not crash 🐸💎", createdAt: "2025-08-25T12:00:00Z" },
    expected: {
      target_type: "ranking",
      extracted_value: { asset: "PEPE", ranking: 10, currency: "USD" },
      timeframe: { explicit: false, start: null, end: null },
    },
  },
  {
    input: { text: "AVAX breaking into top 5 by market cap soon! 🚀", createdAt: "2025-08-25T12:00:00Z" },
    expected: {
      target_type: "ranking",
      extracted_value: { asset: "AVAX", ranking: 5, currency: "USD" },
      timeframe: { explicit: false, start: null, end: null },
    },
  },
  {
    input: { text: "RT @market_news: Crypto market volatility hits new highs this week. This is exactly why I don't make predictions anymore 🤷‍♂️", createdAt: "2025-08-25T12:00:00Z" },
    expected: {
      target_type: "none",
      timeframe: { explicit: false, start: null, end: null },
    },
    humanSentiment: -20,
  },
  {
    input: { text: "Here's how to read candlestick charts for crypto trading. Thread 🧵", createdAt: "2025-08-25T12:00:00Z" },
    expected: {
      target_type: "none",
      timeframe: { explicit: false, start: null, end: null },
    },
    humanSentiment: 0,
  },
];

const CLASSES = ["target_price", "pct_change", "range", "ranking", "none"] as const;
type TargetClass = typeof CLASSES[number];

function initConfusionMatrix() {
  const matrix: Record<TargetClass, Record<TargetClass, number>> = {
    target_price: { target_price: 0, pct_change: 0, range: 0, ranking: 0, none: 0 },
    pct_change: { target_price: 0, pct_change: 0, range: 0, ranking: 0, none: 0 },
    range: { target_price: 0, pct_change: 0, range: 0, ranking: 0, none: 0 },
    ranking: { target_price: 0, pct_change: 0, range: 0, ranking: 0, none: 0 },
    none: { target_price: 0, pct_change: 0, range: 0, ranking: 0, none: 0 },
  };
  return matrix;
}

function updateConfusion(matrix: ReturnType<typeof initConfusionMatrix>, gold: TargetClass, pred: TargetClass) {
  matrix[gold][pred] += 1;
}

function percent(n: number, d: number): string {
  if (d === 0) return "0.0%";
  return ((n / d) * 100).toFixed(1) + "%";
}

function deepGet<T>(obj: any, path: string[]): T | undefined {
  let cur = obj;
  for (const p of path) {
    if (cur == null) return undefined;
    cur = cur[p];
  }
  return cur as T;
}

function isNumber(x: any): x is number {
  return typeof x === "number" && !Number.isNaN(x);
}

// Spearman rank correlation coefficient
function spearmanCorrelation(x: number[], y: number[]): number {
  if (x.length !== y.length || x.length === 0) return 0;
  
  const n = x.length;
  
  // Create rank arrays
  const rankX = getRanks(x);
  const rankY = getRanks(y);
  
  // Calculate differences and sum of squared differences
  let sumD2 = 0;
  for (let i = 0; i < n; i++) {
    const d = rankX[i] - rankY[i];
    sumD2 += d * d;
  }
  
  // Spearman correlation formula
  const rho = 1 - (6 * sumD2) / (n * (n * n - 1));
  return rho;
}

function getRanks(arr: number[]): number[] {
  const indexed = arr.map((value, index) => ({ value, index }));
  indexed.sort((a, b) => a.value - b.value);
  
  const ranks = new Array(arr.length);
  for (let i = 0; i < indexed.length; i++) {
    ranks[indexed[i].index] = i + 1;
  }
  
  return ranks;
}

function evaluateOne(pred: Output, gold: Partial<Output>): {
  numericExact: boolean | null;
  timeframeExplicitMatch: boolean | null;
} {
  let numericExact: boolean | null = null;
  switch (pred.target_type) {
    case "target_price": {
      const gp = deepGet<number>(gold, ["extracted_value", "price"]);
      const pp = deepGet<number>(pred, ["extracted_value", "price"]);
      numericExact = isNumber(gp) && isNumber(pp) ? gp === pp : null;
      break;
    }
    case "pct_change": {
      const gp = deepGet<number>(gold, ["extracted_value", "percentage"]);
      const pp = deepGet<number>(pred, ["extracted_value", "percentage"]);
      numericExact = isNumber(gp) && isNumber(pp) ? gp === pp : null;
      break;
    }
    case "range": {
      const gmin = deepGet<number>(gold, ["extracted_value", "min"]);
      const gmax = deepGet<number>(gold, ["extracted_value", "max"]);
      const pmin = deepGet<number>(pred, ["extracted_value", "min"]);
      const pmax = deepGet<number>(pred, ["extracted_value", "max"]);
      numericExact = isNumber(gmin) && isNumber(gmax) && isNumber(pmin) && isNumber(pmax)
        ? gmin === pmin && gmax === pmax
        : null;
      break;
    }
    case "ranking": {
      const gr = deepGet<number>(gold, ["extracted_value", "ranking"]);
      const pr = deepGet<number>(pred, ["extracted_value", "ranking"]);
      numericExact = isNumber(gr) && isNumber(pr) ? gr === pr : null;
      break;
    }
    case "none":
      numericExact = null;
      break;
  }

  const gexp = deepGet<boolean>(gold, ["timeframe", "explicit"]);
  const pexp = deepGet<boolean>(pred, ["timeframe", "explicit"]);
  const timeframeExplicitMatch = typeof gexp === "boolean" && typeof pexp === "boolean" ? gexp === pexp : null;

  return { numericExact, timeframeExplicitMatch };
}

type BenchStats = {
  name: string;
  batchSize: number;
  count: number;
  failures: number;
  mean: number;
  p50: number;
  p95: number;
  p99: number;
  stddev: number;
  min: number;
  max: number;
};

async function benchmark(name: string, fn: (i: ParseInput) => Promise<Output> | Output, inputs: ParseInput[], batchSize: number): Promise<BenchStats> {
  const times: number[] = [];
  let failures = 0;

  const runOne = async (inp: ParseInput) => {
    const t0 = performance.now();
    try {
      const out = await fn(inp);
      const t1 = performance.now();
      times.push(t1 - t0);
      return out;
    } catch (e) {
      failures += 1;
      const t1 = performance.now();
      times.push(t1 - t0);
      return null;
    }
  };

  if (batchSize <= 1) {
    for (const i of inputs) {
      await runOne(i);
    }
  } else {
    for (let k = 0; k < inputs.length; k += batchSize) {
      const chunk = inputs.slice(k, k + batchSize);
      await Promise.all(chunk.map(runOne));
    }
  }

  times.sort((a, b) => a - b);
  const p = (q: number) => times.length ? times[Math.min(times.length - 1, Math.floor(q * times.length))] : 0;
  const p50 = p(0.5);
  const p95 = p(0.95);
  const p99 = p(0.99);
  const mean = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
  const variance = times.length ? times.reduce((acc, t) => acc + Math.pow(t - mean, 2), 0) / times.length : 0;
  const stddev = Math.sqrt(variance);
  const min = times[0] ?? 0;
  const max = times[times.length - 1] ?? 0;

  console.log(`\n[Cost Report] ${name} batch=${batchSize}`);
  console.log(`count=${times.length} failures=${failures}`);
  console.log(`mean=${mean.toFixed(1)}ms stddev=${stddev.toFixed(1)}ms min=${min.toFixed(1)}ms max=${max.toFixed(1)}ms`);
  console.log(`p50=${p50.toFixed(1)}ms p95=${p95.toFixed(1)}ms p99=${p99.toFixed(1)}ms`);

  return { name, batchSize, count: times.length, failures, mean, p50, p95, p99, stddev, min, max };
}

type ClassReport = {
  perClass: Record<TargetClass, { support: number; precision: number; recall: number; f1: number }>;
  accuracy: number;
  macro: { precision: number; recall: number; f1: number };
  micro: { precision: number; recall: number; f1: number };
};

function classificationReport(confusion: ReturnType<typeof initConfusionMatrix>): ClassReport {
  const perClass = {} as ClassReport["perClass"];
  let total = 0;
  let correct = 0;
  let tpSum = 0, fpSum = 0, fnSum = 0;

  for (const g of CLASSES as readonly TargetClass[]) {
    const row = confusion[g];
    const support = Object.values(row).reduce((a, b) => a + b, 0);
    total += support;
    const tp = row[g];
    correct += tp;
    const fp = (CLASSES as readonly TargetClass[]).reduce((acc, c) => acc + confusion[c][g], 0) - tp;
    const fn = support - tp;
    tpSum += tp; fpSum += fp; fnSum += fn;
    const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
    const recall = support === 0 ? 0 : tp / support;
    const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
    perClass[g] = { support, precision, recall, f1 };
  }

  const accuracy = total === 0 ? 0 : correct / total;
  const macro = {
    precision: (CLASSES as readonly TargetClass[]).reduce((a, c) => a + perClass[c].precision, 0) / CLASSES.length,
    recall: (CLASSES as readonly TargetClass[]).reduce((a, c) => a + perClass[c].recall, 0) / CLASSES.length,
    f1: (CLASSES as readonly TargetClass[]).reduce((a, c) => a + perClass[c].f1, 0) / CLASSES.length,
  };
  const microPrecision = tpSum + fpSum === 0 ? 0 : tpSum / (tpSum + fpSum);
  const microRecall = tpSum + fnSum === 0 ? 0 : tpSum / (tpSum + fnSum);
  const microF1 = microPrecision + microRecall === 0 ? 0 : (2 * microPrecision * microRecall) / (microPrecision + microRecall);

  return { perClass, accuracy, macro, micro: { precision: microPrecision, recall: microRecall, f1: microF1 } };
}

async function evaluate(name: string, fn: (i: ParseInput) => Promise<Output> | Output) {
  console.log(`\n=== Evaluating ${name} ===`);

  const confusion = initConfusionMatrix();
  let total = 0;
  let correct = 0;
  let numericAvailable = 0;
  let numericCorrect = 0;
  let tfAvail = 0;
  let tfCorrect = 0;
  const numericPerClass: Record<TargetClass, { avail: number; correct: number }> = {
    target_price: { avail: 0, correct: 0 },
    pct_change: { avail: 0, correct: 0 },
    range: { avail: 0, correct: 0 },
    ranking: { avail: 0, correct: 0 },
    none: { avail: 0, correct: 0 },
  };
  const tfPerClass: Record<TargetClass, { avail: number; correct: number }> = {
    target_price: { avail: 0, correct: 0 },
    pct_change: { avail: 0, correct: 0 },
    range: { avail: 0, correct: 0 },
    ranking: { avail: 0, correct: 0 },
    none: { avail: 0, correct: 0 },
  };

  // Sentiment correlation tracking
  const humanSentiments: number[] = [];
  const predictedSentiments: number[] = [];

  for (const { input, expected, humanSentiment } of labeled) {
    const pred = await fn(input);

    const goldClass = expected.target_type as TargetClass;
    const predClass = pred.target_type as TargetClass;

    updateConfusion(confusion, goldClass, predClass);
    total += 1;
    if (goldClass === predClass) correct += 1;

    const { numericExact, timeframeExplicitMatch } = evaluateOne(pred, expected);

    if (numericExact !== null) {
      numericAvailable += 1;
      if (numericExact) numericCorrect += 1;
      numericPerClass[goldClass].avail += 1;
      if (numericExact) numericPerClass[goldClass].correct += 1;
    }

    if (timeframeExplicitMatch !== null) {
      tfAvail += 1;
      if (timeframeExplicitMatch) tfCorrect += 1;
      tfPerClass[goldClass].avail += 1;
      if (timeframeExplicitMatch) tfPerClass[goldClass].correct += 1;
    }

    // Collect sentiment scores for correlation
    if (typeof humanSentiment === 'number' && typeof pred.bear_bull === 'number') {
      humanSentiments.push(humanSentiment);
      predictedSentiments.push(pred.bear_bull);
    }
  }

  // Per-class accuracies
  console.log("\nConfusion Matrix (rows=gold, cols=pred):");
  const header = [""] .concat(CLASSES as unknown as string[]).join("\t");
  console.log(header);
  for (const g of CLASSES as readonly TargetClass[]) {
    const row = [g as string];
    for (const p of CLASSES as readonly TargetClass[]) row.push(String(confusion[g][p]));
    console.log(row.join("\t"));
  }

  // Classification metrics
  const report = classificationReport(confusion);
  console.log("\nClassification Report:");
  console.log("Class\tSupport\tPrecision\tRecall\tF1");
  for (const c of CLASSES as readonly TargetClass[]) {
    const r = report.perClass[c];
    console.log(`${c}\t${r.support}\t${(r.precision*100).toFixed(1)}%\t${(r.recall*100).toFixed(1)}%\t${(r.f1*100).toFixed(1)}%`);
  }

  // Overall accuracy
  console.log("\nTarget Type Accuracy:", percent(correct, total), `(${correct}/${total})`);
  console.log(
    `Macro Precision=${percent(report.macro.precision, 1)} Macro Recall=${percent(report.macro.recall, 1)} Macro F1=${percent(report.macro.f1, 1)}`
  );
  console.log(
    `Micro Precision=${percent(report.micro.precision, 1)} Micro Recall=${percent(report.micro.recall, 1)} Micro F1=${percent(report.micro.f1, 1)}`
  );

  // Numeric extraction accuracy
  console.log("Numeric Exact-Match Accuracy:", percent(numericCorrect, numericAvailable), `(${numericCorrect}/${numericAvailable})`);
  console.log("Per-Class Numeric Exact-Match Availability/Accuracy:");
  for (const c of CLASSES as readonly TargetClass[]) {
    const s = numericPerClass[c];
    const acc = s.avail ? percent(s.correct, s.avail) : "n/a";
    console.log(`  ${c}: avail=${s.avail} correct=${s.correct} acc=${acc}`);
  }

  // Timeframe explicitness accuracy
  console.log("Timeframe Explicitness Accuracy:", percent(tfCorrect, tfAvail), `(${tfCorrect}/${tfAvail})`);
  console.log("Per-Class Timeframe Explicitness Availability/Accuracy:");
  for (const c of CLASSES as readonly TargetClass[]) {
    const s = tfPerClass[c];
    const acc = s.avail ? percent(s.correct, s.avail) : "n/a";
    console.log(`  ${c}: avail=${s.avail} correct=${s.correct} acc=${acc}`);
  }

  // Sentiment correlation analysis
  const sentimentCorrelation = humanSentiments.length >= 2 ? spearmanCorrelation(humanSentiments, predictedSentiments) : 0;
  console.log(`\nSentiment Spearman Correlation: ${sentimentCorrelation.toFixed(3)} (n=${humanSentiments.length})`);
  if (sentimentCorrelation >= 0.60) {
    console.log("✅ Sentiment correlation meets quality standard (>0.60)");
  } else if (humanSentiments.length >= 2) {
    console.log("⚠️  Sentiment correlation below quality standard (>0.60)");
  } else {
    console.log("ℹ️  Insufficient sentiment data for correlation analysis");
  }

  return { 
    confusion, 
    totals: { total, correct }, 
    report, 
    numeric: { totalAvailable: numericAvailable, totalCorrect: numericCorrect, perClass: numericPerClass }, 
    timeframe: { totalAvailable: tfAvail, totalCorrect: tfCorrect, perClass: tfPerClass },
    sentiment: { correlation: sentimentCorrelation, sampleSize: humanSentiments.length }
  } as any;
}

(async () => {
  const runLLM = process.env.USE_LLM === "true";

  // Evaluate deterministic parser
  const evalDet = await evaluate("Deterministic Parser", (i) => parsePrediction(i));

  // Benchmarks (cost-like report)
  const inputs = labeled.map((x) => x.input);
  const detB1 = await benchmark("Deterministic Parser", (i) => parsePrediction(i), inputs, 1);
  const detB16 = await benchmark("Deterministic Parser", (i) => parsePrediction(i), inputs, 16);

  if (runLLM) {
    const evalLlm = await evaluate("LLM Parser (Groq)", (i) => parsePredictionWithLlm(i));
    const llmB1 = await benchmark("LLM Parser (Groq)", (i) => parsePredictionWithLlm(i), inputs, 1);
    const llmB16 = await benchmark("LLM Parser (Groq)", (i) => parsePredictionWithLlm(i), inputs, 16);

    if (process.env.EVAL_JSON) {
      const payload = { evalDet, detB1, detB16, evalLlm, llmB1, llmB16 };
      fs.writeFileSync(process.env.EVAL_JSON, JSON.stringify(payload, null, 2), "utf-8");
      console.log(`\nSaved JSON report to ${process.env.EVAL_JSON}`);
    }
  } else {
    console.log("\nLLM evaluation skipped. Set USE_LLM=true and GROQ_API_KEY to enable.");
    if (process.env.EVAL_JSON) {
      const payload = { evalDet, detB1, detB16 };
      fs.writeFileSync(process.env.EVAL_JSON, JSON.stringify(payload, null, 2), "utf-8");
      console.log(`Saved JSON report to ${process.env.EVAL_JSON}`);
    }
  }
})();
