"""EDA API — Member 2"""

import logging

from fastapi import APIRouter, HTTPException

from app.core.config import settings
import ml.eda_analysis as eda

logger = logging.getLogger(__name__)
router = APIRouter()


def _handle(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.exception("EDA error")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/overview")
def overview():
    return _handle(eda.get_overview, settings.PROCESSED_DATA_DIR)


@router.get("/trends")
def monthly_trends():
    return _handle(eda.get_monthly_trends, settings.PROCESSED_DATA_DIR)


@router.get("/reviews")
def reviews():
    return _handle(eda.get_review_distribution, settings.PROCESSED_DATA_DIR)


@router.get("/payments")
def payments():
    return _handle(eda.get_payment_analysis, settings.PROCESSED_DATA_DIR)


@router.get("/categories")
def categories(top_n: int = 15):
    return _handle(eda.get_top_categories, settings.PROCESSED_DATA_DIR, top_n)


@router.get("/states")
def states():
    return _handle(eda.get_state_distribution, settings.PROCESSED_DATA_DIR)


@router.get("/delivery")
def delivery():
    return _handle(eda.get_delivery_performance, settings.PROCESSED_DATA_DIR)


@router.get("/dow")
def day_of_week():
    return _handle(eda.get_day_of_week_trend, settings.PROCESSED_DATA_DIR)
