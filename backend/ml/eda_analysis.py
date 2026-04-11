"""
EDA Analysis — Member 2 responsibility
All analytical functions read from the processed master parquet
and return plain Python dicts / lists (JSON-serialisable).
"""

import logging
from pathlib import Path
from typing import Any, Dict, List

import numpy as np
import pandas as pd

from ml.etl_pipeline import load_master

logger = logging.getLogger(__name__)


def _safe_float(val) -> float:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return 0.0
    return float(val)


def get_overview(processed_dir: Path) -> Dict[str, Any]:
    df = load_master(processed_dir)
    delivered = df[df["order_status"] == "delivered"]

    total_orders   = int(len(df))
    total_revenue  = _safe_float(df["order_total"].sum())
    avg_review     = _safe_float(df["review_score"].mean())
    on_time_mask   = delivered["is_late"] == 0
    on_time_rate   = _safe_float(on_time_mask.sum() / max(len(delivered), 1) * 100)
    total_customers = int(df["customer_unique_id"].nunique())
    total_sellers  = int(df["seller_state"].nunique())   # proxy — seller id not in master
    avg_delivery   = _safe_float(delivered["delivery_days"].mean())
    total_cats     = int(df["main_category"].nunique())

    return {
        "total_orders":          total_orders,
        "total_revenue":         round(total_revenue, 2),
        "avg_review_score":      round(avg_review, 2),
        "on_time_delivery_rate": round(on_time_rate, 2),
        "total_customers":       total_customers,
        "total_sellers":         total_sellers,
        "avg_delivery_days":     round(avg_delivery, 2),
        "total_categories":      total_cats,
    }


def get_monthly_trends(processed_dir: Path) -> List[Dict[str, Any]]:
    df = load_master(processed_dir)
    df = df[df["year_month"].notna() & (df["year_month"] != "NaT")]

    trends = (
        df.groupby("year_month")
        .agg(order_count=("order_id", "count"), revenue=("order_total", "sum"))
        .reset_index()
        .sort_values("year_month")
    )
    return [
        {
            "year_month":   row["year_month"],
            "order_count":  int(row["order_count"]),
            "revenue":      round(_safe_float(row["revenue"]), 2),
        }
        for _, row in trends.iterrows()
    ]


def get_review_distribution(processed_dir: Path) -> List[Dict[str, Any]]:
    df = load_master(processed_dir)
    total = len(df)
    dist = (
        df["review_score"]
        .dropna()
        .astype(int)
        .value_counts()
        .sort_index()
        .reset_index()
    )
    dist.columns = ["score", "count"]
    return [
        {
            "score":      int(row["score"]),
            "count":      int(row["count"]),
            "percentage": round(row["count"] / total * 100, 2),
        }
        for _, row in dist.iterrows()
    ]


def get_payment_analysis(processed_dir: Path) -> List[Dict[str, Any]]:
    df = load_master(processed_dir)
    total = len(df)
    pay = (
        df.groupby("payment_type")
        .agg(count=("order_id", "count"), total_value=("payment_value", "sum"))
        .reset_index()
        .sort_values("count", ascending=False)
    )
    return [
        {
            "payment_type": row["payment_type"],
            "count":        int(row["count"]),
            "total_value":  round(_safe_float(row["total_value"]), 2),
            "percentage":   round(row["count"] / total * 100, 2),
        }
        for _, row in pay.iterrows()
    ]


def get_top_categories(processed_dir: Path, top_n: int = 15) -> List[Dict[str, Any]]:
    df = load_master(processed_dir)
    cats = (
        df.groupby("main_category")
        .agg(
            order_count=("order_id", "count"),
            revenue=("order_total", "sum"),
            avg_review=("review_score", "mean"),
        )
        .reset_index()
        .sort_values("revenue", ascending=False)
        .head(top_n)
    )
    return [
        {
            "category":    row["main_category"],
            "order_count": int(row["order_count"]),
            "revenue":     round(_safe_float(row["revenue"]), 2),
            "avg_review":  round(_safe_float(row["avg_review"]), 2),
        }
        for _, row in cats.iterrows()
    ]


def get_state_distribution(processed_dir: Path) -> List[Dict[str, Any]]:
    df = load_master(processed_dir)
    cust = df.groupby("customer_state")["customer_unique_id"].nunique().reset_index()
    cust.columns = ["state", "customer_count"]

    sell = df.groupby("seller_state")["order_id"].count().reset_index()
    sell.columns = ["state", "seller_orders"]

    merged = cust.merge(sell, on="state", how="outer").fillna(0).sort_values(
        "customer_count", ascending=False
    )
    return [
        {
            "state":          row["state"],
            "customer_count": int(row["customer_count"]),
            "seller_orders":  int(row["seller_orders"]),
        }
        for _, row in merged.iterrows()
    ]


def get_delivery_performance(processed_dir: Path) -> Dict[str, Any]:
    df = load_master(processed_dir)
    delivered = df[df["order_status"] == "delivered"].copy()

    avg_days    = _safe_float(delivered["delivery_days"].mean())
    median_days = _safe_float(delivered["delivery_days"].median())
    on_time_rate = _safe_float(
        (delivered["is_late"] == 0).sum() / max(len(delivered), 1) * 100
    )
    late_rate = 100 - on_time_rate

    # Bucket delivery days for a histogram
    bins   = [0, 5, 10, 15, 20, 25, 30, 40, 60]
    labels = ["0-5", "6-10", "11-15", "16-20", "21-25", "26-30", "31-40", "41-60"]
    delivered["bucket"] = pd.cut(
        delivered["delivery_days"], bins=bins, labels=labels, include_lowest=True
    )
    hist = delivered["bucket"].value_counts().sort_index().reset_index()
    hist.columns = ["bucket", "count"]

    return {
        "avg_delivery_days":    round(avg_days, 2),
        "median_delivery_days": round(median_days, 2),
        "on_time_rate":         round(on_time_rate, 2),
        "late_rate":            round(late_rate, 2),
        "delivery_distribution": [
            {"bucket": str(r["bucket"]), "count": int(r["count"])}
            for _, r in hist.iterrows()
        ],
    }


def get_day_of_week_trend(processed_dir: Path) -> List[Dict[str, Any]]:
    df = load_master(processed_dir)
    order = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    dow = (
        df.groupby("day_of_week")["order_id"]
        .count()
        .reindex(order)
        .reset_index()
    )
    dow.columns = ["day", "order_count"]
    return [
        {"day": row["day"], "order_count": int(row["order_count"])}
        for _, row in dow.iterrows()
    ]
