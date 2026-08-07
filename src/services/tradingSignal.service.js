// src/services/tradingSignal.service.js
//
// IMPORTANT / HONESTY NOTE
// ------------------------
// The thesis describes "AI-powered trading bots." This reference
// implementation does NOT ship a real market-connected ML model — that
// would require licensed live market-data feeds and a trained model, both
// out of scope for a companion codebase. Instead, this module implements a
// transparent, deterministic, RULE-BASED technical-signal engine (SMA
// crossover + RSI) over a reproducible simulated price series, so the full
// request → indicator → signal pipeline is real, testable, and swappable.
//
// To connect it to a real feed: replace `generateSeries()` with a fetch to
// a market-data provider (e.g. CoinGecko, Binance REST API) and keep the
// rest of the pipeline (SMA/RSI/signal) unchanged. See README "Extending
// with a real market-data feed."

import { createHash } from "node:crypto";

/**
 * Deterministic pseudo-random generator seeded by a string, so the same
 * symbol always produces the same demo series within a given day (useful
 * for tests and reproducible demos without a database of historical ticks).
 */
function seededRandom(seed) {
  let h = parseInt(createHash("sha256").update(seed).digest("hex").slice(0, 8), 16);
  return function () {
    h = (h * 1664525 + 1013904223) >>> 0;
    return h / 0xffffffff;
  };
}

/**
 * Generates a synthetic daily-close price series using a bounded random
 * walk. `basePrice` anchors the series near a realistic value for the
 * asset; `days` controls how many points are produced.
 */
export function generateSeries(symbol, basePrice = 100, days = 60) {
  const rand = seededRandom(`${symbol}:${new Date().toISOString().slice(0, 10)}`);
  const series = [];
  let price = basePrice;
  for (let i = 0; i < days; i++) {
    const drift = (rand() - 0.5) * 0.06; // +/-3% daily move
    price = Math.max(0.0001, price * (1 + drift));
    series.push(Number(price.toFixed(6)));
  }
  return series;
}

/** Simple Moving Average over the last `window` points. */
export function sma(series, window) {
  if (series.length < window) return null;
  const slice = series.slice(-window);
  return slice.reduce((a, b) => a + b, 0) / window;
}

/** Relative Strength Index (Wilder's method, simplified). */
export function rsi(series, window = 14) {
  if (series.length < window + 1) return null;
  const slice = series.slice(-(window + 1));
  let gains = 0;
  let losses = 0;
  for (let i = 1; i < slice.length; i++) {
    const change = slice[i] - slice[i - 1];
    if (change >= 0) gains += change;
    else losses -= change;
  }
  const avgGain = gains / window;
  const avgLoss = losses / window;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

/**
 * Combines a fast/slow SMA crossover with RSI overbought/oversold levels
 * into a single BUY / SELL / HOLD signal with a naive confidence score.
 * This mirrors a common beginner-education heuristic — it is intentionally
 * simple and explainable rather than optimized for real returns.
 */
export function getSignal(symbol, basePrice = 100) {
  const series = generateSeries(symbol, basePrice);
  const fast = sma(series, 5);
  const slow = sma(series, 20);
  const rsiValue = rsi(series, 14);
  const lastPrice = series[series.length - 1];

  let signal = "HOLD";
  let reasons = [];

  if (fast !== null && slow !== null) {
    if (fast > slow) {
      signal = "BUY";
      reasons.push("5-day SMA is above the 20-day SMA (bullish crossover).");
    } else if (fast < slow) {
      signal = "SELL";
      reasons.push("5-day SMA is below the 20-day SMA (bearish crossover).");
    }
  }

  if (rsiValue !== null) {
    if (rsiValue >= 70) {
      signal = "SELL";
      reasons.push(`RSI is ${rsiValue.toFixed(1)} (overbought, ≥70).`);
    } else if (rsiValue <= 30) {
      signal = "BUY";
      reasons.push(`RSI is ${rsiValue.toFixed(1)} (oversold, ≤30).`);
    }
  }

  if (reasons.length === 0) {
    reasons.push("No strong trend or momentum signal detected.");
  }

  const confidence = Math.min(0.95, 0.4 + reasons.length * 0.2);

  return {
    symbol,
    lastPrice,
    indicators: {
      sma_fast_5d: fast,
      sma_slow_20d: slow,
      rsi_14d: rsiValue,
    },
    signal,
    confidence: Number(confidence.toFixed(2)),
    reasons,
    disclaimer:
      "Educational, rule-based signal generated from a simulated price series. Not financial advice.",
  };
}
