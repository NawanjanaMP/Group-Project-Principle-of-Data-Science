"""ETL API — Member 1"""

import json
import logging
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, HTTPException

from app.core.config import settings
import ml.etl_pipeline as pipeline

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/status")
def get_etl_status():
    return pipeline.get_status()


@router.post("/run")
def run_etl(background_tasks: BackgroundTasks):
    status = pipeline.get_status()
    if status["status"] == "running":
        raise HTTPException(status_code=409, detail="ETL pipeline is already running.")

    background_tasks.add_task(
        pipeline.run_pipeline,
        settings.RAW_DATA_DIR,
        settings.PROCESSED_DATA_DIR,
    )
    return {"message": "ETL pipeline started.", "status": "running"}


@router.get("/quality-report")
def get_quality_report():
    report_path: Path = settings.PROCESSED_DATA_DIR / "quality_report.json"
    if not report_path.exists():
        raise HTTPException(
            status_code=404,
            detail="Quality report not found. Run the ETL pipeline first.",
        )
    with open(report_path, "r") as f:
        return json.load(f)
