from pydantic_settings import BaseSettings
from pathlib import Path
from typing import List
import os

BASE_DIR = Path(__file__).resolve().parent.parent.parent  # → .../backend/
PROJECT_ROOT = BASE_DIR.parent                              # → .../Group-Project-Principle-of-Data-Science/


class Settings(BaseSettings):
    APP_NAME: str = "Olist Analytics API"
    VERSION: str = "1.0.0"
    DEBUG: bool = False

    BASE_DIR: Path = BASE_DIR
    # Raw CSVs live in DataSet/ at the project root (one level above backend/)
    RAW_DATA_DIR: Path = PROJECT_ROOT / "DataSet"
    DATA_DIR: Path = BASE_DIR / "data"
    PROCESSED_DATA_DIR: Path = BASE_DIR / "data" / "processed"

    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://localhost:80",
    ]

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()

# Ensure directories exist at startup
settings.DATA_DIR.mkdir(parents=True, exist_ok=True)
settings.PROCESSED_DATA_DIR.mkdir(parents=True, exist_ok=True)
