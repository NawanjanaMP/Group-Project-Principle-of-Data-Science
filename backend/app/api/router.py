from fastapi import APIRouter
from app.api import etl, eda, clustering, forecasting

api_router = APIRouter()

api_router.include_router(etl.router,         prefix="/etl",         tags=["ETL"])
api_router.include_router(eda.router,         prefix="/eda",         tags=["EDA"])
api_router.include_router(clustering.router,  prefix="/clustering",  tags=["Clustering"])
api_router.include_router(forecasting.router, prefix="/forecasting", tags=["Forecasting"])
