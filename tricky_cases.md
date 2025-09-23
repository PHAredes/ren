# Tricky Cases - Dataset Analysis

This document lists challenging examples found in the dataset and why they are tricky for the current parsing rules in `src/`.
Each example includes: input text, expected behavior, what happens today, and guidance for future improvements.

---

## 13) Multiple Assets and Predictions in Single Post

- Input:
  - "Solana $SOL rejected again. Buy the dip at $176 or the breakout at $207. Target stays $300."
- Expected:
  - Parser should choose the primary prediction (likely target_price: $300) and note the conditional logic.
- Current behavior:
  - Likely picks first price token ($176) and ignores context.
- Why tricky:
  - Multiple price points with different contexts (entry vs target).
  - Conditional logic ("buy at X OR Y") requires semantic understanding.
- Future idea:
  - Implement priority system: targets > entries, or parse multiple predictions per post.

---

## 14) Multiple Assets with Cross-References

- Input:
  - "$ETH vs $BTC - 3W. Supertrend just flipped green. Last time this happened, Ethereum pumped +260% against Bitcoin."
- Expected:
  - `pct_change` for ETH: +260%, with historical context noted.
- Current behavior:
  - May get confused by two assets and miss the percentage.
- Why tricky:
  - Comparative analysis between two assets.
  - Historical reference that's not a current prediction.
- Future idea:
  - Detect comparative language and attribute prediction to primary asset.

---

## 15) Multiple Timeframes in Single Prediction

- Input:
  - "Tom Lee just said he thinks Ethereum $ETH could hit $5,500 in the near term and end the year at $10,000-$12,000"
- Expected:
  - Choose primary prediction (likely the range $10,000-$12,000 EOY).
- Current behavior:
  - May pick first price ($5,500) and miss the more specific range prediction.
- Why tricky:
  - Multiple predictions with different timeframes in one sentence.
  - Attribution to third party (Tom Lee).
- Future idea:
  - Parse multiple predictions or prioritize more specific/longer-term targets.

---

## 16) Pure Babblish - No Measurable Predictions

- Inputs:
  - "Feels like we're about to witness something big, but I have no idea what."
  - "Everyone is bullish, which makes me bearish, which probably makes me wrong."
  - "Every dip looks like the last dip until it doesn't."
  - "Crypto markets are so unpredictable right now. Nobody knows what's happening"
  - "The chart looks like it wants to go up, but also like it wants to go down. Classic."
- Expected:
  - `target_type`: `none` with appropriate sentiment analysis.
- Current behavior:
  - Should correctly return `none` but sentiment may be challenging.
- Why tricky:
  - Philosophical/meta commentary about markets without specific predictions.
  - Contradictory sentiment signals (bullish/bearish confusion).
  - Sarcasm and self-deprecating humor.
- Future idea:
  - Improve sentiment analysis for meta-commentary and contradictory statements.

---

## 17) Humorous/Sarcastic Range Predictions

- Input:
  - "SOL gonna crab between $180-$220 until my ex stops liking my Instagram stories which could be anywhere from 3 days to 3 years"
- Expected:
  - `range`: $180-$220, `timeframe.explicit`: false (humorous condition).
- Current behavior:
  - Should parse range correctly but timeframe will be challenging.
- Why tricky:
  - Valid technical prediction mixed with humorous personal references.
  - Timeframe is intentionally vague and comedic.
- Future idea:
  - Detect humorous conditions and mark timeframe as non-explicit with appropriate notes.

---

## 18) Conditional Predictions with Personal References

- Input:
  - "AVAX consolidating $24-$31 but only on Tuesdays when Mercury isn't in retrograde and my horoscope says buy the dip"
- Expected:
  - `range`: $24-$31, note the absurd conditions.
- Current behavior:
  - Should parse range but may struggle with the conditional logic.
- Why tricky:
  - Valid price range mixed with obviously non-serious conditions.
  - Astrological references that are clearly satirical.
- Future idea:
  - Detect satirical conditions and note them while preserving the core prediction.

---

## 19) Implicit Asset Context (Rare in Dataset)

- Input:
  - "If I had a dollar for every time someone called the bottom, I'd have more than my portfolio is worth."
- Expected:
  - `target_type`: `none` (no specific asset or prediction).
- Current behavior:
  - Should correctly return `none`.
- Why tricky:
  - References "the bottom" without specifying which asset.
  - Self-deprecating humor about portfolio performance.
- Future idea:
  - Context-aware parsing could infer asset from conversation thread.

---

## 20) Technical Analysis Without Clear Predictions

- Input:
  - "$BTC is now at a very crucial level. If this level holds, BTC could see a reversal. Otherwise, the dump could be severe."
- Expected:
  - `target_type`: `none` (conditional analysis, not a firm prediction).
- Current behavior:
  - Should return `none` but may pick up on "reversal" or "dump" sentiment.
- Why tricky:
  - Technical analysis that presents scenarios rather than predictions.
  - Conditional language ("if...then") without specific targets.
- Future idea:
  - Distinguish between scenario analysis and firm predictions.

---

## 21) Impossible/Satirical Predictions

- Input:
  - "DOGE hitting $2.50 when my ex finally texts me back (never)"
  - "ADA will touch $10 when my grandmother finally understands what blockchain is"
  - "DOGE will be the most valuable cryptocurrency in the universe when Elon colonizes Mars"
- Expected:
  - Parse the price target but note the satirical/impossible condition.
- Current behavior:
  - May parse price correctly but miss the humor/impossibility.
- Why tricky:
  - Valid price predictions with obviously impossible or humorous conditions.
  - Parenthetical clarifications that negate the prediction.
- Future idea:
  - Detect satirical markers and adjust confidence/notes accordingly.

---

## 22) Extreme/Unrealistic Price Targets

- Input:
  - "XRP will be worth $589 per coin and rank #1 globally"
- Expected:
  - `target_price`: $589, but note the extreme/unrealistic nature.
- Current behavior:
  - Should parse correctly but may not flag as unrealistic.
- Why tricky:
  - Mathematically possible but economically unrealistic predictions.
  - May indicate delusion or extreme optimism bias.
- Future idea:
  - Add reality checks based on market cap implications.

---

## 23) Ambiguous Timeframes

- Input:
  - "BTC to $100k. It's inevitable."
- Expected:
  - `target_price`: $100k, `timeframe.explicit`: false.
- Current behavior:
  - May default to a non-explicit timeframe, but the confidence is low.
- Why tricky:
  - The timeframe is not specified, requiring the parser to make an assumption.
  - "Inevitable" implies a long-term prediction, but it is not explicit.
- Future idea:
  - Improve the parser to better handle implicit timeframes and assign a confidence score.

---

## How to Use These Cases

- Manually test via the API: `POST /parse_prediction`.
- Integrate into future golden tests as the parser evolves.
- Document assumptions in `notes` for transparency when returning `none`.
- Use these examples to improve both deterministic rules and LLM prompts.
- Consider adding a "confidence" score for ambiguous cases.
- Test sentiment analysis on contradictory and sarcastic content.