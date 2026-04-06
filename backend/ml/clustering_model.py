"""
Clustering Model — Member 3 responsibility
Performs RFM analysis then K-Means clustering on Olist customers.

Performance strategy:
- RFM is computed once and cached to disk (processed/rfm.parquet)
- Elbow data is cached to processed/elbow_cache.json
- KMeans results are cached per k to processed/kmeans_{k}.json
- Sampling to MAX_SAMPLE rows before fitting keeps wall-clock time < 10 s
"""

import json
import logging
from pathlib import Path
from typing import Any, Dict, List

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans, MiniBatchKMeans
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

from ml.etl_pipeline import load_master

logger = logging.getLogger(__name__)

MAX_SAMPLE = 20_000   # rows used for model fitting (speed vs accuracy trade-off)

SEGMENT_LABELS = {
    0: "Champions",
    1: "Loyal Customers",
    2: "At Risk",
    3: "New Customers",
    4: "Lost Customers",
}


# ── RFM helpers ───────────────────────────────────────────────────────────────

def _compute_rfm(df: pd.DataFrame) -> pd.DataFrame:
    df = df[df["order_status"] == "delivered"].copy()
    df["order_purchase_timestamp"] = pd.to_datetime(
        df["order_purchase_timestamp"], errors="coerce"
    )
    snapshot = df["order_purchase_timestamp"].max() + pd.Timedelta(days=1)

    rfm = (
        df.groupby("customer_unique_id")
        .agg(
            recency=("order_purchase_timestamp", lambda x: (snapshot - x.max()).days),
            frequency=("order_id", "nunique"),
            monetary=("order_total", "sum"),
        )
        .reset_index()
    )
    return rfm[rfm["monetary"] > 0].copy()


def _get_rfm_cached(processed_dir: Path) -> pd.DataFrame:
    """Load RFM from cache; compute and save if missing."""
    cache = processed_dir / "rfm.parquet"
    if cache.exists():
        logger.info("Loading RFM from cache.")
        return pd.read_parquet(cache)

    logger.info("Computing RFM (first time — will be cached)…")
    df  = load_master(processed_dir)
    rfm = _compute_rfm(df)
    rfm.to_parquet(cache, index=False)
    logger.info(f"RFM cached: {len(rfm):,} customers.")
    return rfm


def _scale(rfm: pd.DataFrame) -> np.ndarray:
    return StandardScaler().fit_transform(rfm[["recency", "frequency", "monetary"]])


# ── Public API ────────────────────────────────────────────────────────────────

def get_rfm_stats(processed_dir: Path) -> Dict[str, Any]:
    rfm = _get_rfm_cached(processed_dir)
    return {
        "total_customers":   int(len(rfm)),
        "avg_recency":       round(float(rfm["recency"].mean()), 2),
        "avg_frequency":     round(float(rfm["frequency"].mean()), 2),
        "avg_monetary":      round(float(rfm["monetary"].mean()), 2),
        "median_recency":    round(float(rfm["recency"].median()), 2),
        "median_frequency":  round(float(rfm["frequency"].median()), 2),
        "median_monetary":   round(float(rfm["monetary"].median()), 2),
    }


def get_elbow_data(processed_dir: Path, k_max: int = 10) -> List[Dict[str, Any]]:
    cache = processed_dir / f"elbow_k{k_max}.json"
    if cache.exists():
        logger.info("Returning cached elbow data.")
        with open(cache) as f:
            return json.load(f)

    rfm    = _get_rfm_cached(processed_dir)
    sample = rfm.sample(min(MAX_SAMPLE, len(rfm)), random_state=42)
    X      = _scale(sample)

    results = []
    for k in range(2, k_max + 1):
        # MiniBatchKMeans is much faster on large datasets
        km     = MiniBatchKMeans(n_clusters=k, random_state=42, n_init=3, batch_size=1024)
        labels = km.fit_predict(X)
        sil    = float(silhouette_score(X, labels, sample_size=min(5000, len(X))))
        results.append({
            "k":          k,
            "inertia":    round(float(km.inertia_), 2),
            "silhouette": round(sil, 4),
        })
        logger.info(f"Elbow k={k}  inertia={km.inertia_:.1f}  sil={sil:.4f}")

    with open(cache, "w") as f:
        json.dump(results, f)
    return results


def run_kmeans(processed_dir: Path, n_clusters: int = 4) -> Dict[str, Any]:
    cache = processed_dir / f"kmeans_{n_clusters}.json"
    if cache.exists():
        logger.info(f"Returning cached KMeans k={n_clusters}.")
        with open(cache) as f:
            return json.load(f)

    rfm    = _get_rfm_cached(processed_dir)
    sample = rfm.sample(min(MAX_SAMPLE, len(rfm)), random_state=42).copy()
    X      = _scale(sample)

    km = MiniBatchKMeans(n_clusters=n_clusters, random_state=42, n_init=5, batch_size=1024)
    sample["cluster"] = km.fit_predict(X)

    # Label clusters by avg monetary (high → Champions)
    monetary_rank = (
        sample.groupby("cluster")["monetary"]
        .mean()
        .sort_values(ascending=False)
        .index
    )
    label_map = {
        cid: SEGMENT_LABELS.get(rank, f"Segment {rank}")
        for rank, cid in enumerate(monetary_rank)
    }
    sample["segment_label"] = sample["cluster"].map(label_map)

    summary = (
        sample.groupby(["cluster", "segment_label"])
        .agg(
            count=("customer_unique_id", "count"),
            avg_recency=("recency", "mean"),
            avg_frequency=("frequency", "mean"),
            avg_monetary=("monetary", "mean"),
        )
        .reset_index()
    )
    total = len(sample)
    summary["percentage"] = (summary["count"] / total * 100).round(2)

    scatter = sample.sample(min(1500, len(sample)), random_state=42)

    result = {
        "n_clusters":       n_clusters,
        "total_customers":  int(len(rfm)),
        "cluster_summary": [
            {
                "cluster":       int(r["cluster"]),
                "segment_label": r["segment_label"],
                "count":         int(r["count"]),
                "percentage":    float(r["percentage"]),
                "avg_recency":   round(float(r["avg_recency"]), 2),
                "avg_frequency": round(float(r["avg_frequency"]), 2),
                "avg_monetary":  round(float(r["avg_monetary"]), 2),
            }
            for _, r in summary.iterrows()
        ],
        "scatter_points": [
            {
                "customer_unique_id": row["customer_unique_id"],
                "recency":            round(float(row["recency"]), 2),
                "frequency":          int(row["frequency"]),
                "monetary":           round(float(row["monetary"]), 2),
                "cluster":            int(row["cluster"]),
                "segment_label":      row["segment_label"],
            }
            for _, row in scatter.iterrows()
        ],
    }

    with open(cache, "w") as f:
        json.dump(result, f)
    return result
