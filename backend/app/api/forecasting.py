"""Forecasting API — Member 4"""

import logging

from fastapi import APIRouter, HTTPException, Query

from app.core.config import settings
import ml.forecasting_model as fm

logger = logging.getLogger(__name__)
router = APIRouter()


def _handle(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.exception("Forecasting error")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/orders")
def forecast_orders(
    forecast_months: int = Query(default=6, ge=1, le=24),
    test_size: int = Query(default=3, ge=1, le=6),
):
    return _handle(fm.run_forecast, settings.PROCESSED_DATA_DIR, forecast_months, test_size)


@router.get("/revenue")
def forecast_revenue(
    forecast_months: int = Query(default=6, ge=1, le=24),
    test_size: int = Query(default=3, ge=1, le=6),
):
    return _handle(fm.get_revenue_forecast, settings.PROCESSED_DATA_DIR, forecast_months, test_size)
