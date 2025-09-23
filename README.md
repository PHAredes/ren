# Cryptocurrency Prediction Parser

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![npm version](https://img.shields.io/npm/v/rev.svg)
![Build Status](https://img.shields.io/travis/com/user/repo.svg)

A TypeScript/Node.js service that extracts structured predictions from cryptocurrency social media posts using advanced LLM-based parsing with OpenRouter as the default parser, plus deterministic rule-based fallback.

## Features

- **Advanced LLM parsing**: OpenRouter as default with access to multiple AI models
- **Multi-parser architecture**: LLM parsers (OpenRouter, Groq) with deterministic fallback
- **Prediction types**: Target prices, percentage changes, price ranges, market cap rankings
- **Sentiment analysis**: -100 (very bearish) to +100 (very bullish) scale with emoji recognition
- **Timeframe extraction**: Converts relative time expressions to UTC timestamps
- **Asset normalization**: Supports BTC, ETH, SOL, DOGE, PEPE, AVAX
- **Comprehensive evaluation**: Metrics, confusion matrices, cost analysis

## Quick Start

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
git clone <repository-url>
cd rev
npm install
```

### Environment Setup

Create a `.env` file or set environment variables:

```bash
# Required for default OpenRouter parser
OPENROUTER_API_KEY=your_openrouter_api_key_here

# Optional: Additional LLM parser
GROQ_API_KEY=your_groq_api_key_here

# Optional configurations
OPENROUTER_MODEL=openrouter/auto
LLM_MODEL_NAME=llama-3.1-8b-instant
PORT=3000
```

### Running the Service

```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm run build
npm start
```

The service will be available at `http://localhost:3000`

## API Usage

### POST /parse_prediction

Extract structured prediction data from text.

**Request:**
```json
{
  "post_text": "BTC will hit $100k by end of year 🚀",
  "post_created_at": "2024-01-15T10:30:00Z"
}
```

**Response:**
```json
{
  "post_text": "BTC will hit $100k by end of year 🚀",
  "target_type": "target_price",
  "extracted_value": {
    "asset": "BTC",
    "price": 100000,
    "currency": "USD"
  },
  "bear_bull": 75,
  "timeframe": {
    "explicit": true,
    "start": "2024-01-15T10:30:00Z",
    "end": "2024-12-31T23:59:59Z"
  },
  "notes": [
    "End of year converted to December 31st",
    "Rocket emoji indicates high bullish sentiment"
  ]
}
```

### POST /parse_prediction_bulk

Extract structured prediction data from multiple texts in a single request.

**Request:**
```json
[
  {
    "post_text": "BTC will hit $100k by end of year 🚀",
    "post_created_at": "2024-01-15T10:30:00Z"
  },
  {
    "post_text": "ETH to $5000",
    "post_created_at": "2024-01-15T10:30:00Z"
  }
]
```

**Response:**
```json
[
  {
    "success": true,
    "data": {
      "post_text": "BTC will hit $100k by end of year 🚀",
      "target_type": "target_price",
      "extracted_value": {
        "asset": "BTC",
        "price": 100000,
        "currency": "USD"
      },
      "bear_bull": 75,
      "timeframe": {
        "explicit": true,
        "start": "2024-01-15T10:30:00Z",
        "end": "2024-12-31T23:59:59Z"
      },
      "notes": [
        "End of year converted to December 31st",
        "Rocket emoji indicates high bullish sentiment"
      ]
    }
  },
  {
    "success": true,
    "data": {
      "post_text": "ETH to $5000",
      "target_type": "target_price",
      "extracted_value": {
        "asset": "ETH",
        "price": 5000,
        "currency": "USD"
      },
      "bear_bull": 50,
      "timeframe": {
        "explicit": false,
        "start": "2024-01-15T10:30:00Z",
        "end": null
      },
      "notes": []
    }
  }
]
```

### Parser Selection

The service automatically uses OpenRouter as the default parser when available. You can override this with the `X-Parser` header:

```bash
# OpenRouter parser (default - no header needed)
curl -X POST http://localhost:3000/parse_prediction \
  -H "Content-Type: application/json" \
  -d '{"post_text": "ETH to $5000", "post_created_at": "2024-01-15T10:30:00Z"}'

# Groq LLM parser
curl -X POST http://localhost:3000/parse_prediction \
  -H "Content-Type: application/json" \
  -H "X-Parser: groq" \
  -d '{"post_text": "ETH to $5000", "post_created_at": "2024-01-15T10:30:00Z"}'

# Deterministic parser (fallback)
curl -X POST http://localhost:3000/parse_prediction \
  -H "Content-Type: application/json" \
  -H "X-Parser: deterministic" \
  -d '{"post_text": "ETH to $5000", "post_created_at": "2024-01-15T10:30:00Z"}'
```

## Supported Prediction Types

### 1. Target Price (`target_price`)
```json
{
  "asset": "BTC",
  "price": 80000,
  "currency": "USD"
}
```

### 2. Percentage Change (`pct_change`)
```json
{
  "asset": "SOL",
  "percentage": -40,
  "currency": "USD"
}
```

### 3. Price Range (`range`)
```json
{
  "asset": "ETH",
  "min": 3200,
  "max": 3800,
  "currency": "USD"
}
```

### 4. Market Cap Ranking (`ranking`)
```json
{
  "asset": "PEPE",
  "ranking": 10,
  "currency": "USD"
}
```

### 5. No Prediction (`none`)
For posts without measurable predictions.

## Local Development

### Running in Development Mode

To run the application in development mode with auto-reload, use the following command:

```bash
npm run dev
```

This will start the server and automatically restart it when you make changes to the code.

### Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run specific test suite
npm test -- --testNamePattern="deterministic"

# Run tests with coverage
npm test -- --coverage
```

### Evaluation

```bash
# Evaluate all parsers against the dataset
npm run evaluate

# Evaluate specific parser
npm run evaluate -- --parser deterministic
```

### Type Checking

```bash
npm run lint
```

## Architecture

### Deterministic Parser
- **Rule-based**: Uses regex patterns and token extraction
- **Fast**: No API calls, deterministic results
- **Modular**: Swappable extractors and classifiers

### LLM Parsers
- **OpenRouter** (default): Access to multiple LLM providers with automatic model selection
- **Groq**: Fast inference with Llama models
- **Structured output**: Uses Zod schemas for validation

### Core Components

```
src/
├── parsers/
│   ├── deterministic/          # Rule-based parser
│   │   ├── extractors.ts       # Asset, price, sentiment extraction
│   │   ├── parser-utils.ts     # Token matching utilities
│   │   ├── patterns.ts         # Regex patterns and types
│   │   └── rules.ts            # Classification logic
│   ├── deterministic.ts        # Main deterministic parser
│   ├── groq.ts                # Groq LLM parser
│   └── openrouter.ts          # OpenRouter LLM parser
├── schemas.ts                  # Zod validation schemas
├── server.ts                   # Express server
└── types.ts                    # TypeScript type definitions
```

## Quality Standards

- **Target type classification**: ~70% macro-averaged accuracy
- **Numeric extraction**: 80% exact match requirement
- **Timeframe normalization**: 75% accuracy minimum
- **Sentiment correlation**: >0.60 Spearman correlation with human judgment

## Examples

### Basic Price Target
```bash
curl -X POST http://localhost:3000/parse_prediction \
  -H "Content-Type: application/json" \
  -d '{
    "post_text": "Bitcoin going to $75,000 next month",
    "post_created_at": "2024-01-15T10:30:00Z"
  }'
```

### Percentage Change
```bash
curl -X POST http://localhost:3000/parse_prediction \
  -H "Content-Type: application/json" \
  -d '{
    "post_text": "SOL down 30% this cycle",
    "post_created_at": "2024-01-15T10:30:00Z"
  }'
```

### Price Range
```bash
curl -X POST http://localhost:3000/parse_prediction \
  -H "Content-Type: application/json" \
  -d '{
    "post_text": "ETH consolidating between $3,200-$3,800",
    "post_created_at": "2024-01-15T10:30:00Z"
  }'
```

## Troubleshooting

### Common Issues

1. **OPENROUTER_API_KEY not set**: Set the environment variable for the default parser
2. **No LLM parsers available**: Falls back to deterministic parser automatically
3. **Port already in use**: Change PORT environment variable
4. **TypeScript errors**: Run `npx tsc --noEmit` to check types

### Debug Mode

Set `NODE_ENV=development` for detailed logging:

```bash
NODE_ENV=development npm run dev
```

## Deployment

This application can be deployed using Docker.

### Build the Docker image

```bash
docker build -t rev-crypto-parser .
```

### Run the Docker container

```bash
docker run -p 3000:3000 -e OPENROUTER_API_KEY=your_openrouter_api_key_here rev-crypto-parser
```








