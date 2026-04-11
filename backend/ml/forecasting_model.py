"""
Forecasting Model — Member 4 responsibility

Model selection strategy (most capable → simplest):
  1. Holt-Winters additive seasonal  — requires ≥ 2 × seasonal_periods rows
  2. Holt-Winters additive trend     — requires ≥ 4 rows
  3. Simple Exponential Smoothing    — always works

Results are cached to disk to avoid recomputation on repeated page loads.
"""

import json
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from statsmodels.tsa.holtwinters import ExponentialSmoothing, SimpleExpSmoothing

from ml.etl_pipeline import load_master

logger = logging.getLogger(__name__)

SEASONAL_PERIODS = 12

# Cache version — bump this to invalidate all stored forecast JSONs
CACHE_VERSION = "v3"

# Months to trim from the END of the series.
# The Olist dataset was snapshotted mid-stream: the last 2 months have
# artificially low counts because many orders weren't captured yet.
TRIM_TAIL_MONTHS = 2


# ── Model helpers ─────────────────────────────────────────────────────────────

def _fit_model(series: pd.Series) -> Tuple[Any, str]:
    """
    Fit the best model the data supports.
    Returns (fitted_model, model_name).
    """
    n = len(series)

    # Try full Holt-Winters seasonal
    if n >= 2 * SEASONAL_PERIODS:
        try:
            fit = ExponentialSmoothing(
                series,
                trend="add",
                seasonal="add",
                seasonal_periods=SEASONAL_PERIODS,
                initialization_method="estimated",
            ).fit(optimized=True)
            logger.info("Using Holt-Winters seasonal model.")
            return fit, "Holt-Winters (trend + seasonal)"
        except Exception as e:
            logger.warning(f"Seasonal model failed ({e}), trying trend-only.")

    # Try trend-only Holt-Winters (Holt's linear)
    if n >= 4:
        try:
            fit = ExponentialSmoothing(
                series,
                trend="add",
                seasonal=None,
                initialization_method="estimated",
            ).fit(optimized=True)
            logger.info("Using Holt linear trend model.")
            return fit, "Holt Linear Trend"
        except Exception as e:
            logger.warning(f"Trend model failed ({e}), falling back to SES.")

    # Simple Exponential Smoothing — always works
    fit = SimpleExpSmoothing(series, initialization_method="estimated").fit(optimized=True)
    logger.info("Using Simple Exponential Smoothing.")
    return fit, "Simple Exponential Smoothing"


def _mape(actual: np.ndarray, predicted: np.ndarray) -> float:
    mask = actual != 0
    if mask.sum() == 0:
        return 0.0
    return float(np.mean(np.abs((actual[mask] - predicted[mask]) / actual[mask])) * 100)


# ── Series builders ───────────────────────────────────────────────────────────

def _trim_tail(series: pd.Series) -> pd.Series:
    """
    Drop the last TRIM_TAIL_MONTHS periods.
    The Olist snapshot cuts off mid-stream, so the final months have
    artificially low counts that would mislead the trend model.
    """
    if len(series) > TRIM_TAIL_MONTHS:
        series = series.iloc[:-TRIM_TAIL_MONTHS]
    return series


def _monthly_orders(df: pd.DataFrame) -> pd.Series:
    df = df[df["year_month"].notna() & (df["year_month"] != "NaT")].copy()
    monthly = (
        df.groupby("year_month")["order_id"]
        .count()
        .reset_index()
        .rename(columns={"order_id": "order_count"})
        .sort_values("year_month")
    )
    monthly.index = pd.PeriodIndex(monthly["year_month"], freq="M")
    return _trim_tail(monthly["order_count"].astype(float))


def _monthly_revenue(df: pd.DataFrame) -> pd.Series:
    df = df[df["year_month"].notna() & (df["year_month"] != "NaT")].copy()
    monthly = (
        df.groupby("year_month")["order_total"]
        .sum()
        .reset_index()
        .sort_values("year_month")
    )
    monthly.index = pd.PeriodIndex(monthly["year_month"], freq="M")
    return _trim_tail(monthly["order_total"].astype(float))


# ── Core forecasting logic ────────────────────────────────────────────────────

def _forecast_series(
    series: pd.Series,
    forecast_months: int,
    test_size: int,
) -> Dict[str, Any]:
    if len(series) < 6:
        raise ValueError(f"Not enough monthly data ({len(series)} months). Need ≥ 6.")

    # Clamp test_size so train always has at least 6 rows
    test_size = min(test_size, max(1, len(series) - 6))

    train = series.iloc[:-test_size]
    test  = series.iloc[-test_size:]

    # Evaluate on train/test split
    eval_fit, model_name = _fit_model(train)
    test_pred = eval_fit.forecast(test_size)

    actual_arr = test.values.astype(float)
    pred_arr   = np.maximum(0, test_pred.values.astype(float))

    mae  = float(mean_absolute_error(actual_arr, pred_arr))
    rmse = float(np.sqrt(mean_squared_error(actual_arr, pred_arr)))
    mape = _mape(actual_arr, pred_arr)
    # r2 can be undefined for tiny test sets — guard it
    try:
        r2 = float(r2_score(actual_arr, pred_arr))
    except Exception:
        r2 = 0.0

    # Refit on full series for future forecast
    full_fit, _ = _fit_model(series)
    future_fc   = full_fit.forecast(forecast_months)
    residual_std = float(np.std(full_fit.resid)) if hasattr(full_fit, "resid") else 0.0
    z = 1.96

    # Historical in-sample values
    fitted_vals = full_fit.fittedvalues if hasattr(full_fit, "fittedvalues") else pd.Series(dtype=float)
    historical: List[Dict[str, Any]] = []
    for period, actual_val in series.items():
        fitted = fitted_vals.get(period, np.nan) if not fitted_vals.empty else np.nan
        historical.append({
            "year_month":  str(period),
            "actual":      round(float(actual_val), 2),
            "predicted":   round(float(fitted), 2) if not np.isnan(fitted) else None,
            "lower_bound": None,
            "upper_bound": None,
        })

    # Future forecast with confidence interval
    forecast_out: List[Dict[str, Any]] = []
    for period, fc_val in future_fc.items():
        fc_val = max(0.0, float(fc_val))
        forecast_out.append({
            "year_month":  str(period),
            "actual":      None,
            "predicted":   round(fc_val, 2),
            "lower_bound": round(max(0.0, fc_val - z * residual_std), 2),
            "upper_bound": round(fc_val + z * residual_std, 2),
        })

    return {
        "model_name":      model_name,
        "metrics": {
            "mae":        round(mae, 2),
            "rmse":       round(rmse, 2),
            "mape":       round(mape, 2),
            "r2":         round(r2, 4),
            "train_size": int(len(train)),
            "test_size":  int(test_size),
        },
        "historical":      historical,
        "forecast":        forecast_out,
        "forecast_months": forecast_months,
    }


# ── Public API ────────────────────────────────────────────────────────────────

def run_forecast(
    processed_dir: Path,
    forecast_months: int = 6,
    test_size: int = 3,
) -> Dict[str, Any]:
    cache = processed_dir / f"forecast_orders_{forecast_months}m_{CACHE_VERSION}.json"
    if cache.exists():
        logger.info("Returning cached order forecast.")
        with open(cache) as f:
            return json.load(f)

    df     = load_master(processed_dir)
    series = _monthly_orders(df)
    result = _forecast_series(series, forecast_months, test_size)

    with open(cache, "w") as f:
        json.dump(result, f)
    return result


def get_revenue_forecast(
    processed_dir: Path,
    forecast_months: int = 6,
    test_size: int = 3,
) -> Dict[str, Any]:
    cache = processed_dir / f"forecast_revenue_{forecast_months}m_{CACHE_VERSION}.json"
    if cache.exists():
        logger.info("Returning cached revenue forecast.")
        with open(cache) as f:
            return json.load(f)

    df     = load_master(processed_dir)
    series = _monthly_revenue(df)
    result = _forecast_series(series, forecast_months, test_size)
    # Revenue forecast doesn't need all metrics fields — keep consistent shape
    result.setdefault("metrics", {})

    with open(cache, "w") as f:
        json.dump(result, f)
    return result
