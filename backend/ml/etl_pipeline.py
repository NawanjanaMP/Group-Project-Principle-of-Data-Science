"""
ETL Pipeline — Member 1 responsibility
Extracts all 9 Olist CSVs, merges them into a master dataframe,
cleans missing values, engineers features, and saves to parquet.
"""

import json
import logging
from datetime import datetime
from pathlib import Path
from typing import Dict

import numpy as np
import pandas as pd

logger = logging.getLogger(__name__)

# Singleton status so the API can poll progress
_etl_status: Dict = {"status": "idle", "progress": 0, "message": "ETL not yet run."}


def get_status() -> Dict:
    return _etl_status


def _set_status(status: str, progress: int, message: str) -> None:
    global _etl_status
    _etl_status = {"status": status, "progress": progress, "message": message}
    logger.info(f"ETL [{progress}%] {status}: {message}")


# ── Extract ───────────────────────────────────────────────────────────────────

def _extract(raw_dir: Path) -> Dict[str, pd.DataFrame]:
    files = {
        "orders":       "olist_orders_dataset.csv",
        "customers":    "olist_customers_dataset.csv",
        "order_items":  "olist_order_items_dataset.csv",
        "payments":     "olist_order_payments_dataset.csv",
        "reviews":      "olist_order_reviews_dataset.csv",
        "products":     "olist_products_dataset.csv",
        "sellers":      "olist_sellers_dataset.csv",
        "geolocation":  "olist_geolocation_dataset.csv",
        "translations": "product_category_name_translation.csv",
    }

    dfs: Dict[str, pd.DataFrame] = {}
    for key, filename in files.items():
        path = raw_dir / filename
        if not path.exists():
            raise FileNotFoundError(
                f"Raw file not found: {path}. "
                "Make sure the DataSet folder is mounted / accessible."
            )
        logger.info(f"Loading {filename}…")
        if key == "geolocation":
            # 1M rows — deduplicate by zip prefix immediately
            df = pd.read_csv(path, encoding="utf-8", dtype=str)
            df = df.drop_duplicates(subset=["geolocation_zip_code_prefix"])
            df["geolocation_lat"] = pd.to_numeric(df["geolocation_lat"], errors="coerce")
            df["geolocation_lng"] = pd.to_numeric(df["geolocation_lng"], errors="coerce")
        else:
            df = pd.read_csv(path, encoding="utf-8")
        dfs[key] = df
        logger.info(f"  → {len(dfs[key]):,} rows")

    return dfs


# ── Transform ─────────────────────────────────────────────────────────────────

def _transform(dfs: Dict[str, pd.DataFrame]) -> pd.DataFrame:
    orders      = dfs["orders"].copy()
    customers   = dfs["customers"].copy()
    order_items = dfs["order_items"].copy()
    payments    = dfs["payments"].copy()
    reviews     = dfs["reviews"].copy()
    products    = dfs["products"].copy()
    sellers     = dfs["sellers"].copy()
    translations = dfs["translations"].copy()

    # Strip BOM from translations header
    translations.columns = [c.lstrip("\ufeff").strip() for c in translations.columns]

    # ── Date parsing ─────────────────────────────────────────────────────────
    date_cols = [
        "order_purchase_timestamp", "order_approved_at",
        "order_delivered_carrier_date", "order_delivered_customer_date",
        "order_estimated_delivery_date",
    ]
    for col in date_cols:
        orders[col] = pd.to_datetime(orders[col], errors="coerce")

    # ── Feature engineering on orders ────────────────────────────────────────
    orders["delivery_days"] = (
        orders["order_delivered_customer_date"] - orders["order_purchase_timestamp"]
    ).dt.days

    orders["estimated_days"] = (
        orders["order_estimated_delivery_date"] - orders["order_purchase_timestamp"]
    ).dt.days

    orders["is_late"] = (
        orders["order_delivered_customer_date"] > orders["order_estimated_delivery_date"]
    ).astype("Int8")

    orders["approval_hours"] = (
        orders["order_approved_at"] - orders["order_purchase_timestamp"]
    ).dt.total_seconds() / 3600

    orders["year"]       = orders["order_purchase_timestamp"].dt.year
    orders["month"]      = orders["order_purchase_timestamp"].dt.month
    orders["year_month"] = orders["order_purchase_timestamp"].dt.to_period("M").astype(str)
    orders["day_of_week"] = orders["order_purchase_timestamp"].dt.day_name()

    # ── Aggregate payments per order ──────────────────────────────────────────
    payment_agg = (
        payments.groupby("order_id")
        .agg(
            payment_value=("payment_value", "sum"),
            payment_installments=("payment_installments", "max"),
            payment_type=(
                "payment_type",
                lambda x: x.mode().iloc[0] if not x.mode().empty else "unknown",
            ),
        )
        .reset_index()
    )

    # ── Aggregate order items per order ───────────────────────────────────────
    items_agg = (
        order_items.groupby("order_id")
        .agg(
            item_count=("order_item_id", "count"),
            total_price=("price", "sum"),
            total_freight=("freight_value", "sum"),
        )
        .reset_index()
    )
    items_agg["order_total"] = items_agg["total_price"] + items_agg["total_freight"]

    # ── Reviews (keep most recent per order) ──────────────────────────────────
    reviews["review_creation_date"] = pd.to_datetime(
        reviews["review_creation_date"], errors="coerce"
    )
    reviews_clean = (
        reviews.sort_values("review_creation_date")
        .drop_duplicates(subset=["order_id"], keep="last")[
            ["order_id", "review_score"]
        ]
    )

    # ── Products with English category names ──────────────────────────────────
    products_tr = products.merge(translations, on="product_category_name", how="left")
    products_tr["category"] = (
        products_tr["product_category_name_english"]
        .fillna(products_tr["product_category_name"])
        .fillna("unknown")
    )

    # Dominant category per order
    items_with_cat = order_items.merge(
        products_tr[["product_id", "category"]], on="product_id", how="left"
    )
    order_categories = (
        items_with_cat.groupby("order_id")["category"]
        .agg(lambda x: x.mode().iloc[0] if not x.mode().empty else "unknown")
        .reset_index()
        .rename(columns={"category": "main_category"})
    )

    # Dominant seller state per order
    items_with_sellers = order_items.merge(sellers, on="seller_id", how="left")
    order_sellers = (
        items_with_sellers.groupby("order_id")["seller_state"]
        .agg(lambda x: x.mode().iloc[0] if not x.mode().empty else "unknown")
        .reset_index()
    )

    # ── Build master dataframe ────────────────────────────────────────────────
    master = (
        orders
        .merge(customers,       on="customer_id",  how="left")
        .merge(payment_agg,     on="order_id",     how="left")
        .merge(items_agg,       on="order_id",     how="left")
        .merge(reviews_clean,   on="order_id",     how="left")
        .merge(order_categories, on="order_id",    how="left")
        .merge(order_sellers,   on="order_id",     how="left")
    )

    # ── Fill missing values ───────────────────────────────────────────────────
    master["delivery_days"]      = master["delivery_days"].fillna(master["delivery_days"].median())
    master["review_score"]       = master["review_score"].fillna(master["review_score"].median())
    master["payment_value"]      = master["payment_value"].fillna(0)
    master["item_count"]         = master["item_count"].fillna(1)
    master["order_total"]        = master["order_total"].fillna(master["payment_value"])
    master["main_category"]      = master["main_category"].fillna("unknown")
    master["is_late"]            = master["is_late"].fillna(0).astype(int)
    master["seller_state"]       = master["seller_state"].fillna("unknown")
    master["customer_state"]     = master["customer_state"].fillna("unknown")

    # ── Remove outliers (IQR / 99th percentile) ───────────────────────────────
    p99_delivery = master["delivery_days"].quantile(0.99)
    p99_total    = master["order_total"].quantile(0.99)
    master = master[
        (master["delivery_days"] >= 0) & (master["delivery_days"] <= p99_delivery) &
        (master["order_total"]   >= 0) & (master["order_total"]   <= p99_total)
    ].copy()

    logger.info(f"Master dataframe: {master.shape[0]:,} rows × {master.shape[1]} cols")
    return master


# ── Load ──────────────────────────────────────────────────────────────────────

def _load(master: pd.DataFrame, dfs: Dict[str, pd.DataFrame], processed_dir: Path) -> None:
    master.to_parquet(processed_dir / "master.parquet", index=False)
    master.to_csv(processed_dir / "master.csv", index=False)

    report = {
        "total_orders": int(len(master)),
        "date_range": {
            "start": str(master["order_purchase_timestamp"].min()),
            "end":   str(master["order_purchase_timestamp"].max()),
        },
        "missing_values": {
            col: int(master[col].isna().sum())
            for col in master.columns
            if master[col].isna().sum() > 0
        },
        "raw_table_counts": {key: len(df) for key, df in dfs.items()},
        "order_status_distribution": master["order_status"].value_counts().to_dict(),
        "processed_at": datetime.now().isoformat(),
    }
    with open(processed_dir / "quality_report.json", "w") as f:
        json.dump(report, f, indent=2, default=str)

    logger.info(f"Saved processed data to {processed_dir}")


# ── Public API ────────────────────────────────────────────────────────────────

def run_pipeline(raw_dir: Path, processed_dir: Path) -> Dict:
    """Run the full ETL pipeline. Returns final status dict."""
    try:
        _set_status("running", 0, "Initialising ETL pipeline…")

        _set_status("running", 10, "Extracting raw datasets…")
        dfs = _extract(raw_dir)

        _set_status("running", 45, "Transforming & cleaning data…")
        master = _transform(dfs)

        _set_status("running", 80, "Loading processed data…")
        _load(master, dfs, processed_dir)

        _set_status("completed", 100, f"ETL complete — {len(master):,} orders processed.")
    except Exception as exc:
        logger.exception("ETL pipeline failed")
        _set_status("failed", 0, f"ETL failed: {exc}")

    return _etl_status


def load_master(processed_dir: Path) -> pd.DataFrame:
    """Load the processed master parquet. Raises if ETL hasn't been run."""
    path = processed_dir / "master.parquet"
    if not path.exists():
        raise FileNotFoundError(
            "Processed data not found. Please run the ETL pipeline first."
        )
    return pd.read_parquet(path)
