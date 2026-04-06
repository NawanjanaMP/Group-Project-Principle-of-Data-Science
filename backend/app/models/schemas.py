from pydantic import BaseModel
from typing import Any, Dict, List, Optional


# ── Generic ──────────────────────────────────────────────────────────────────

class APIResponse(BaseModel):
    success: bool
    message: str
    data: Optional[Any] = None


# ── ETL ──────────────────────────────────────────────────────────────────────

class ETLStatus(BaseModel):
    status: str           # idle | running | completed | failed
    progress: int         # 0-100
    message: str


class DataQualityReport(BaseModel):
    total_orders: int
    date_range: Dict[str, str]
    missing_values: Dict[str, int]
    raw_table_counts: Dict[str, int]
    order_status_distribution: Dict[str, int]
    processed_at: str


# ── EDA ──────────────────────────────────────────────────────────────────────

class OverviewStats(BaseModel):
    total_orders: int
    total_revenue: float
    avg_review_score: float
    on_time_delivery_rate: float
    total_customers: int
    total_sellers: int
    avg_delivery_days: float
    total_categories: int


class MonthlyTrend(BaseModel):
    year_month: str
    order_count: int
    revenue: float


class ReviewScore(BaseModel):
    score: int
    count: int
    percentage: float


class PaymentType(BaseModel):
    payment_type: str
    count: int
    total_value: float
    percentage: float


class CategoryStat(BaseModel):
    category: str
    order_count: int
    revenue: float
    avg_review: float


class StateStat(BaseModel):
    state: str
    customer_count: int
    seller_count: int


class DeliveryStats(BaseModel):
    avg_delivery_days: float
    median_delivery_days: float
    on_time_rate: float
    late_rate: float
    delivery_distribution: List[Dict[str, Any]]


# ── Clustering ────────────────────────────────────────────────────────────────

class ClusterPoint(BaseModel):
    customer_unique_id: str
    recency: float
    frequency: int
    monetary: float
    cluster: int
    segment_label: str


class ClusterSummary(BaseModel):
    cluster: int
    segment_label: str
    count: int
    percentage: float
    avg_recency: float
    avg_frequency: float
    avg_monetary: float


class ElbowPoint(BaseModel):
    k: int
    inertia: float
    silhouette: float


# ── Forecasting ───────────────────────────────────────────────────────────────

class ForecastPoint(BaseModel):
    year_month: str
    actual: Optional[float]
    predicted: Optional[float]
    lower_bound: Optional[float]
    upper_bound: Optional[float]


class ForecastMetrics(BaseModel):
    mae: float
    rmse: float
    mape: float
    r2: float
    train_size: int
    test_size: int
