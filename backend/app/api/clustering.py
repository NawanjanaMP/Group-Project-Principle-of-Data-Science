"""Clustering API — Member 3"""

import logging

from fastapi import APIRouter, HTTPException, Query

from app.core.config import settings
import ml.clustering_model as cm

logger = logging.getLogger(__name__)
router = APIRouter()


def _handle(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.exception("Clustering error")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/rfm-stats")
def rfm_stats():
    return _handle(cm.get_rfm_stats, settings.PROCESSED_DATA_DIR)


@router.get("/elbow")
def elbow(k_max: int = Query(default=10, ge=3, le=15)):
    return _handle(cm.get_elbow_data, settings.PROCESSED_DATA_DIR, k_max)


@router.get("/kmeans")
def kmeans(n_clusters: int = Query(default=4, ge=2, le=10)):
    return _handle(cm.run_kmeans, settings.PROCESSED_DATA_DIR, n_clusters)
