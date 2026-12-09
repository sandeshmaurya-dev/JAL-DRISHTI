# JAL-DRISHTI: System Architecture & Technical Design
## Uttar Pradesh Statewide Groundwater Monitoring, Prediction & Early Warning Platform

```
+---------------------------------------------------------------------------------------------------------+
|                                           DATA INGESTION LAYER                                          |
|                                                                                                         |
|  +--------------------+  +---------------------+  +--------------------+  +--------------------------+  |
|  |   ISRO Bhuvan      |  |  CGWB & NWIC        |  |  IMD & Open-Meteo  |  |  Administrative GIS      |  |
|  |   OGC WMS / WFS    |  |  GWRA & Telemetry   |  |  & NASA POWER      |  |  Survey of India / 75 UP |  |
|  |   (LULC & Water)   |  |  (1150+ Stations)   |  |  (Daily Weather)   |  |  Districts & Blocks   |  |
|  +---------+----------+  +----------+----------+  +---------+----------+  +------------+-------------+  |
+------------|------------------------|-----------------------|--------------------------|----------------+
             |                        |                       |                          |
             v                        v                       v                          v
+---------------------------------------------------------------------------------------------------------+
|                                        DATA PIPELINE & CLEANING                                         |
|                                                                                                         |
|  * Coordinate Bounds Checking (UP Box: 23.8°N - 31.5°N, 77.0°E - 84.8°E)                               |
|  * mbgl Depth Unit Normalization & Anomaly Filter (0.0 to 100.0 mbgl bounds)                            |
|  * Name Resolution & Standardization (Prayagraj/Allahabad, Ayodhya/Faizabad, Amroha/J.P. Nagar)        |
|  * Time-Series Alignment & Missing Interval Imputation Tracking                                         |
|  * Raw Preservation: data/raw/ -> Cleaned Output: data/processed/                                      |
+---------------------------------------------------------------------------------------------------------+
                                              |
                                              v
+---------------------------------------------------------------------------------------------------------+
|                                        STORAGE & DATABASE LAYER                                         |
|                                                                                                         |
|  +-----------------------------+  +----------------------------+  +----------------------------------+  |
|  | Districts & Blocks Entity   |  | Monitoring Stations &      |  | Weather Observations &           |  |
|  | (75 Districts, 836 Blocks,  |  | Time-Series mbgl Readings  |  | Forecasts (Rainfall, ET0, Temp,  |  |
|  | CGWB SoE %, Extractable)    |  | (Pre/Post Monsoon, DWLR)   |  | Rolling 7/30/60/90-day Sums)     |  |
|  +-----------------------------+  +----------------------------+  +----------------------------------+  |
|  +-----------------------------+  +----------------------------+  +----------------------------------+  |
|  | Early Warning Alerts Log    |  | Data Source Sync Audit     |  | ML Model Artifacts &             |  |
|  | (NORMAL, WATCH, WARNING,    |  | (Freshness, Errors,        |  | Evaluation Metrics Logs          |  |
|  | CRITICAL + Rationale)       |  | Telemetry Counter)         |  | (MAE, RMSE, R2, Feature Imp.)    |  |
|  +-----------------------------+  +----------------------------+  +----------------------------------+  |
+---------------------------------------------------------------------------------------------------------+
                                              |
                                              v
+---------------------------------------------------------------------------------------------------------+
|                                    ANALYTICS & PREDICTIVE ML ENGINE                                     |
|                                                                                                         |
|  * Stage of Extraction (SoE) Classification (CGWB Benchmark: Safe, Semi-Critical, Critical, Over-Expl.)|
|  * Seasonal Hydrograph Fluctuation: Δmbgl = Pre-monsoon - Post-monsoon                                  |
|  * Machine Learning Pipeline: Random Forest Regressor & Gradient Boosting Ensemble                     |
|    - Features: Lagged water level, 30/60/90-day cumulative rainfall, rainfall anomaly %, ET0, Temp, SoE|
|    - Time-Based Train/Test Split (Temporal Cross-Validation)                                           |
|    - Uncertainty Quantification: 95% Confidence Prediction Intervals                                   |
|  * Strict Separation: Actual Measurements vs Model Predictions vs Estimated Risk                       |
+---------------------------------------------------------------------------------------------------------+
                                              |
                                              v
+---------------------------------------------------------------------------------------------------------+
|                                       EARLY WARNING ALERT ENGINE                                        |
|                                                                                                         |
|  * Risk Severity Classifier:                                                                            |
|    - NORMAL: Healthy water table, normal rainfall, SoE < 70%                                            |
|    - WATCH: Minor water table decline, slight rainfall deficit, SoE 70-90%                              |
|    - WARNING: Significant YoY decline (>0.5 m/yr), persistent dry spell, SoE 90-100%                    |
|    - CRITICAL: Severe depletion (>1 m/yr drop or >25 mbgl depth), SoE > 100%, severe drought risk        |
|  * Alert Synthesizer: Generates clear, non-technical rationales, recent rain stats, and advisories      |
|  * Automated Dispatcher: In-App Broadcast, Email Digest Generator, Telegram Alert Webhook Integration  |
+---------------------------------------------------------------------------------------------------------+
                                              |
                                              v
+---------------------------------------------------------------------------------------------------------+
|                                        APPLICATION BACKEND (FastAPI)                                    |
|                                                                                                         |
|  * REST Endpoints: /api/overview, /api/districts, /api/stations, /api/map/choropleth, /api/alerts,      |
|    /api/weather, /api/predict, /api/reports/district/{id}                                               |
|  * In-Memory Caching & Background Sync Worker                                                          |
|  * CORS Enabled, Structured Pydantic Schemas                                                            |
+---------------------------------------------------------------------------------------------------------+
                                              |
                                              v
+---------------------------------------------------------------------------------------------------------+
|                                       INTERACTIVE FRONTEND & MAP                                        |
|                                                                                                         |
|  * Leaflet Interactive Choropleth Map of 75 UP Districts                                               |
|  * ISRO Bhuvan OGC WMS Layer Toggles:                                                                  |
|    - Live Bhuvan Waterbodies (amrut_ph1:UP_*_Waterbodies_Poly_V0)                                       |
|    - Bhuvan Land Use / Land Cover (timeseries:lulc250)                                                  |
|  * Monitoring Stations Cluster with mbgl depth badges & historical trend sparklines                     |
|  * Responsive Dashboard:                                                                                |
|    - Overview KPI Cards (Stations, Monitored Districts, Alert Summary, Freshness)                       |
|    - District & Block Deep Dive with Time-Series Hydrographs & Rainfall Correlation                     |
|    - Active Alerts Management Console with Filter by Risk Level                                         |
|    - Data Sources & Connected APIs Real-Time Health Status                                              |
|    - Exportable District Groundwater Diagnostic Reports (CSV / JSON)                                   |
+---------------------------------------------------------------------------------------------------------+
```

---

## Technical Specifications

### 1. Backend Service
- **Framework:** FastAPI / Python 3.14
- **Web Server:** Uvicorn ASGI
- **Data Engine:** Pandas, NumPy, Scikit-learn, Shapely
- **Database:** SQLite (local development) / PostgreSQL+PostGIS ready via SQLAlchemy ORM

### 2. Frontend & Geospatial Presentation
- **Mapping:** Leaflet.js 1.9.4 with Leaflet Choropleth and WMS Tile Layer extensions
- **OGC Tile Provider:** ISRO Bhuvan GeoServer WMS (`bhuvan-vec3.nrsc.gov.in`)
- **Visual Analytics:** Chart.js for hydrographs, rainfall bar charts, and feature importance
- **CSS Architecture:** Modern dark/light glassmorphic UI, responsive across mobile, tablet, and desktop

### 3. Safety & Scientific Validity Guarantees
- **mbgl Notation:** Clear visual labels indicating that larger mbgl = deeper water table = greater stress.
- **Data Lineage:** Every displayed value carries provenance metadata: `source`, `measurement_date`, `confidence_level`, and `is_synthetic` flag.
- **Fail-Safe Operation:** Graceful degradation if remote government servers experience downtime or timeouts.
