# Olist E-Commerce Analytics Dashboard

**Principle of Data Science — Coursework 2**  

A full-stack, production-ready web application for analysing the Brazilian E-Commerce (Olist) dataset. The platform covers the complete data science pipeline — ETL, Exploratory Data Analysis, Customer Segmentation (Clustering), and Demand Forecasting — served through an interactive React dashboard backed by a FastAPI REST API.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Option A — Local Development (Recommended)](#option-a--local-development-recommended)
  - [Option B — Docker (One Command)](#option-b--docker-one-command)
- [Using the Application](#using-the-application)
- [API Reference](#api-reference)
- [Dataset](#dataset)

---

## Project Overview

The application analyses **99,441 orders** placed on the Olist marketplace between **September 2016 and October 2018**, across 9 relational datasets covering customers, orders, payments, reviews, products, sellers, and geolocation.

| Module | What it does |
|---|---|
| **ETL Pipeline** | Extracts all 9 CSVs, merges them into a single master dataset, cleans missing values, removes outliers, and engineers features (delivery days, lateness flag, order total, etc.) |
| **EDA** | 8 interactive charts — monthly order volume & revenue trends, review score distribution, payment methods, top categories, state-wise geography, delivery performance, and day-of-week patterns |
| **Clustering** | RFM (Recency, Frequency, Monetary) customer segmentation using Mini-Batch K-Means. Includes an elbow / silhouette curve to select the optimal number of clusters and a labelled scatter plot |
| **Forecasting** | Holt-Winters Exponential Smoothing for monthly order volume and revenue. Auto-selects the best model (seasonal → trend → simple) based on available data. Outputs MAE, RMSE, MAPE, R², and a 95% confidence interval |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, Recharts, React Router v6, Axios |
| Backend | Python 3.11, FastAPI, Uvicorn |
| Data Science | Pandas, NumPy, Scikit-learn, Statsmodels |
| Infrastructure | Docker, Docker Compose, Nginx |

---

## Project Structure

```
Group-Project-Principle-of-Data-Science/
│
├── DataSet/                        # Raw Olist CSV files (9 files)
│
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI application entry point
│   │   ├── core/config.py          # Settings & directory paths
│   │   ├── models/schemas.py       # Pydantic response models
│   │   └── api/
│   │       ├── etl.py              # ETL endpoints
│   │       ├── eda.py              # EDA endpoints
│   │       ├── clustering.py       # Clustering endpoints
│   │       └── forecasting.py      # Forecasting endpoints
│   ├── ml/
│   │   ├── etl_pipeline.py         # Extract → Transform → Load logic
│   │   ├── eda_analysis.py         # Analysis functions
│   │   ├── clustering_model.py     # RFM + Mini-Batch K-Means
│   │   └── forecasting_model.py    # Holt-Winters with auto fallback
│   ├── data/
│   │   └── processed/              # Generated after ETL run (gitignored)
│   ├── requirements.txt
│   └── Dockerfile
│
├── frontend/
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── App.jsx                 # Router layout
│   │   ├── services/api.js         # Axios API client
│   │   ├── pages/
│   │   │   ├── Home.jsx            # Dashboard overview
│   │   │   ├── ETLPage.jsx         # ETL pipeline control
│   │   │   ├── EDAPage.jsx         # EDA charts
│   │   │   ├── ClusteringPage.jsx  # Clustering analysis
│   │   │   └── ForecastingPage.jsx # Forecasting model
│   │   └── components/shared/      # Navbar, Sidebar, StatCard, etc.
│   ├── package.json
│   ├── vite.config.js
│   └── Dockerfile
│
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## Getting Started

### Prerequisites

- **Python 3.10+** — [python.org](https://www.python.org/downloads/)
- **Node.js 18+** — [nodejs.org](https://nodejs.org/)
- **Docker Desktop** *(only for Option B)* — [docker.com](https://www.docker.com/products/docker-desktop/)

---

### Option A — Local Development (Recommended)

#### 1. Clone the repository

```bash
git clone <your-repo-url>
cd Group-Project-Principle-of-Data-Science
```

#### 2. Start the Backend

```bash
cd backend

# Create and activate a virtual environment
python -m venv venv

# Windows
venv\Scripts\activate
# macOS / Linux
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start the API server
uvicorn app.main:app --reload
```

The API will be available at **http://localhost:8000**  
Interactive API docs: **http://localhost:8000/docs**

#### 3. Start the Frontend

Open a **new terminal**:

```bash
cd frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
```

The dashboard will be available at **http://localhost:5173**

---

### Option B — Docker (One Command)

Requires Docker Desktop to be running.

```bash
# From the project root
docker-compose up --build
```

| Service | URL |
|---|---|
| Dashboard | http://localhost:80 |
| API | http://localhost:8000 |
| API Docs | http://localhost:8000/docs |

To stop:

```bash
docker-compose down
```

---

## Using the Application

> **Important:** The ETL pipeline must be run before any other section will display data.

### Step-by-step

1. Open the dashboard at `http://localhost:5173`
2. Navigate to **ETL Pipeline** in the sidebar
3. Click **"Run Pipeline"** — this processes all 9 CSVs (30–60 seconds on first run)
4. Once the status shows **COMPLETED**, all other pages become available
5. Explore **EDA**, **Clustering**, and **Forecasting** from the sidebar

### Clustering tips
- Click **"Compute"** on the Elbow Curve card to find the optimal K
- Click a **K number** (2–6) to run K-Means and view customer segments
- Results are cached — subsequent loads are near-instant

### Forecasting tips
- Select a **forecast horizon** (3 / 6 / 9 / 12 months) using the buttons
- The model auto-selects between Holt-Winters seasonal, Holt linear trend, or Simple Exponential Smoothing based on data length
- Cached after first run — switching horizons is fast

---

## API Reference

All endpoints are prefixed with `/api`. Full interactive docs available at `/docs`.

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/etl/status` | ETL pipeline status & progress |
| `POST` | `/api/etl/run` | Trigger ETL pipeline (background task) |
| `GET` | `/api/etl/quality-report` | Data quality report JSON |
| `GET` | `/api/eda/overview` | KPI summary statistics |
| `GET` | `/api/eda/trends` | Monthly order volume & revenue |
| `GET` | `/api/eda/reviews` | Review score distribution |
| `GET` | `/api/eda/payments` | Payment method breakdown |
| `GET` | `/api/eda/categories` | Top N categories by revenue |
| `GET` | `/api/eda/states` | Customer & seller distribution by state |
| `GET` | `/api/eda/delivery` | Delivery performance stats |
| `GET` | `/api/eda/dow` | Orders by day of week |
| `GET` | `/api/clustering/rfm-stats` | RFM aggregate statistics |
| `GET` | `/api/clustering/elbow` | Elbow + silhouette curve data |
| `GET` | `/api/clustering/kmeans` | K-Means clustering results |
| `GET` | `/api/forecasting/orders` | Order volume forecast |
| `GET` | `/api/forecasting/revenue` | Revenue forecast |

---

## Dataset

**Brazilian E-Commerce Public Dataset by Olist**  
Source: [https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce)

| File | Rows | Description |
|---|---|---|
| `olist_orders_dataset.csv` | 99,441 | Order lifecycle & timestamps |
| `olist_customers_dataset.csv` | 99,441 | Customer location & ID |
| `olist_order_items_dataset.csv` | 112,650 | Products, prices & freight per order |
| `olist_order_payments_dataset.csv` | 103,886 | Payment type, value & installments |
| `olist_order_reviews_dataset.csv` | 104,719 | Review scores & comments |
| `olist_products_dataset.csv` | 32,951 | Product categories & dimensions |
| `olist_sellers_dataset.csv` | 3,095 | Seller location |
| `olist_geolocation_dataset.csv` | 1,000,163 | Lat/lng per zip code |
| `product_category_name_translation.csv` | 70 | Portuguese → English category names |

**Time range:** September 2016 – October 2018
