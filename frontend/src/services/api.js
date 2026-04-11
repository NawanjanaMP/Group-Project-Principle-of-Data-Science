import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 120_000, // 2 min for ETL runs
})

// ── ETL ────────────────────────────────────────────────────────────────────
export const etlAPI = {
  getStatus:       () => api.get('/etl/status'),
  runPipeline:     () => api.post('/etl/run'),
  getQualityReport:() => api.get('/etl/quality-report'),
}

// ── EDA ────────────────────────────────────────────────────────────────────
export const edaAPI = {
  getOverview:     () => api.get('/eda/overview'),
  getTrends:       () => api.get('/eda/trends'),
  getReviews:      () => api.get('/eda/reviews'),
  getPayments:     () => api.get('/eda/payments'),
  getCategories:   (topN = 15) => api.get(`/eda/categories?top_n=${topN}`),
  getStates:       () => api.get('/eda/states'),
  getDelivery:     () => api.get('/eda/delivery'),
  getDow:          () => api.get('/eda/dow'),
}

// ── Clustering ─────────────────────────────────────────────────────────────
export const clusteringAPI = {
  getRFMStats:  () => api.get('/clustering/rfm-stats'),
  getElbow:     (kMax = 10) => api.get(`/clustering/elbow?k_max=${kMax}`),
  getKMeans:    (k = 4) => api.get(`/clustering/kmeans?n_clusters=${k}`),
}

// ── Forecasting ────────────────────────────────────────────────────────────
export const forecastingAPI = {
  getOrderForecast:   (months = 6) => api.get(`/forecasting/orders?forecast_months=${months}`),
  getRevenueForecast: (months = 6) => api.get(`/forecasting/revenue?forecast_months=${months}`),
}

export default api
