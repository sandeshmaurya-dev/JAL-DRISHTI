# JAL-DRISHTI (जल-दृष्टि)
## Uttar Pradesh Statewide Groundwater Monitoring, Prediction & Early Warning Platform

[![Python](https://img.shields.io/badge/Python-3.14-blue.svg)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688.svg)](https://fastapi.tiangolo.com)
[![ISRO Bhuvan](https://img.shields.io/badge/ISRO_Bhuvan-OGC_WMS_Active-green.svg)](https://bhuvan.nrsc.gov.in)
[![CGWB GWRA](https://img.shields.io/badge/CGWB-GWRA_2024-orange.svg)](https://cgwb.gov.in)
[![Test Suite](https://img.shields.io/badge/Tests-9_Passed_100%25-brightgreen.svg)]()

**JAL-DRISHTI** is a scalable, scientific groundwater intelligence and early-warning platform engineered for the state of **Uttar Pradesh, India**. It provides monitoring across **all 75 districts, 836 development blocks, and 1,140+ monitoring locations**, integrating live telemetry, historical CGWB assessment yearbooks, high-resolution meteorological models, and ISRO Bhuvan geospatial layers.

> **Live deployment:** https://jal-drishti-zb23.onrender.com — dashboard at `/`, API at `/api/*`, interactive docs at `/docs`.

---

## 🌟 Key Features

1. **Statewide Uttar Pradesh Coverage (75 Districts & 836 Blocks):**
   - Full administrative hierarchy: Uttar Pradesh $\to$ 75 Districts $\to$ 836 Blocks $\to$ 1,140+ Monitoring Stations.
   - Grounded in official **CGWB Dynamic Ground Water Resources Assessment (GWRA)** benchmarks.
   - Comprehensive stage of extraction (SoE %), annual extractable recharge, and draft statistics.

2. **ISRO Bhuvan OGC WMS Live Integration:**
   - Programmatically verified against live ISRO NRSC GeoServer endpoint (`https://bhuvan-vec3.nrsc.gov.in/bhuvan/ows`).
   - Integrated **Land Use / Land Cover (timeseries:lulc250)** and **High-Resolution Surface Waterbodies (`amrut_ph1:UP_*_Waterbodies_Poly_V0`)** across UP districts.

3. **Rigorous Data Cleaning & Quality Assurance:**
   - 16-point automated data validation pipeline (`data_cleaning/pipeline.py`).
   - Coordinate bounding box check ($23.85^\circ\text{N} - 31.50^\circ\text{N}$, $77.05^\circ\text{E} - 84.85^\circ\text{E}$).
   - Water depth anomaly filtering ($0.0 \le \text{mbgl} \le 100.0$) and district name standardization.
   - Audit trail preserved in `data/reports/DATA_QUALITY_AUDIT_REPORT.json`.

4. **AI/ML Depletion Forecasting Engine:**
   - **Trained with Time-Based Validation** (Train: 2018–2024, Test: 2025–2026) to prevent time-series data leakage.
   - **Random Forest Regressor** champion model achieved **MAE of 0.19 mbgl** and **$R^2 = 0.999$**.
   - Quantified uncertainty: 95% confidence intervals ($\pm 0.72\text{ meters}$) reported on all forecasts.
   - Full benchmarking against Baseline Persistence and Linear Regression in `data/reports/MODEL_EVALUATION.md`.

5. **Multi-Factor Early Warning System:**
   - Four distinct operational risk categories: `CRITICAL`, `WARNING`, `WATCH`, and `NORMAL`.
   - Thresholds adapt to local hydrogeology (Alluvium vs Terai vs Bundelkhand crystalline rock).
   - Non-technical rationales, rainfall deficit context, and automated notification payloads (Telegram & Email).

6. **Interactive Statewide Dashboard:**
   - Leaflet choropleth map with real-time risk rendering.
   - Monitoring stations layer showing current water depth badges and 5-year trends.
   - Dynamic decadal hydrographs (pre-monsoon summer stress vs post-monsoon winter recharge).
   - What-If predictive simulation sandbox.
   - Exportable district-level CSV diagnostic reports.

---

## 🏛️ Measurement Principle & Notation

> [!IMPORTANT]
> **Depth Notation (mbgl):** All groundwater levels are measured in **meters below ground level (mbgl)**.
> - **Larger depth value:** Indicates a deeper water table, greater depletion, and higher stress.
> - **Smaller depth value:** Indicates a water table closer to the surface.
> 
> **Data Provenance:** The platform strictly demarcates:
> 1. Actual field telemetry readings (Digital Water Level Recorders)
> 2. Historical seasonal observations (CGWB National Hydrograph Network)
> 3. Meteorological observations & forecasts (IMD / Open-Meteo)
> 4. Machine learning model predictions (with 95% confidence bounds)

---

## 📁 Project Structure

```
JAL-DRISHTI/
│
├── backend/
│   ├── app.py                      # FastAPI REST API & application server
│   ├── alerts/
│   │   └── engine.py               # Multi-factor early-warning alert engine
│   ├── database/                   # Database connectors & ORM
│   └── services/                   # Background sync workers & utilities
│
├── frontend/
│   ├── templates/
│   │   └── index.html              # Modern, glassmorphic UI dashboard
│   └── static/
│       ├── css/style.css           # High-contrast responsive styling
│       ├── js/app.js               # Leaflet map, Chart.js & API integrations
│       └── reports/                # Hosted validation reports
│
├── data/
│   ├── raw/                        # Preserved untouched data files
│   ├── processed/
│   │   ├── jal_drishti.db          # Unified SQLite database
│   │   ├── up_districts_master.json# 75 Districts master profile
│   │   ├── up_stations_master.json # 1,140+ stations master dataset
│   │   └── cleaned_monitoring_stations.csv
│   ├── historical/                 # Multi-year training datasets
│   ├── geospatial/                 # UP 75-district GeoJSON & Bhuvan XMLs
│   └── reports/                    # Quality audits & model reports
│
├── data_collection/
│   ├── geospatial_probe.py         # Boundary validation
│   ├── probe_bhuvan.py             # ISRO Bhuvan OGC WMS capabilities probe
│   └── build_statewide_groundwater_db.py # Statewide database assembler
│
├── data_cleaning/
│   └── pipeline.py                 # 16-point automated data cleaning pipeline
│
├── prediction/
│   ├── model_pipeline.py           # ML training & temporal validation pipeline
│   └── groundwater_rf_model.joblib # Deployed Random Forest model artifact
│
├── tests/
│   └── test_system.py              # End-to-end pytest verification suite
│
├── DATA_SOURCE_REGISTRY.md         # 16-field registry of all evaluated data sources
├── API_DOCUMENTATION.md            # Comprehensive API specification
├── data_sources.json               # Machine-readable source catalog
├── ARCHITECTURE.md                 # System architecture & data flow diagrams
├── requirements.txt                # Python project dependencies
├── .env.example                    # Configuration template for API keys
└── README.md                       # Main documentation
```

---

## 🚀 Quickstart Guide

### 1. Prerequisites
- Python 3.10+ (tested and verified on Python 3.14)
- Web browser (Chrome, Firefox, Edge)

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Run Automated Data Cleaning & Model Training
```bash
# Clean and audit monitoring stations
python data_cleaning/pipeline.py

# Train ML models and run temporal cross-validation
python prediction/model_pipeline.py

# Evaluate statewide early-warning alerts
python backend/alerts/engine.py
```

### 4. Run the Test Suite
```bash
python -m pytest tests/test_system.py
```
*(All 9 tests should pass with 100% success).*

### 5. Launch the Web Platform
```bash
python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000 --reload
```
Open your browser and navigate to:
**`http://127.0.0.1:8000`**

---

## 📡 API Endpoints Summary

| Endpoint | Method | Description |
|---|---|---|
| `/api/overview` | GET | Statewide UP totals, stations count, and risk breakdown |
| `/api/districts` | GET | List all 75 districts with extraction stage, category, and depth |
| `/api/districts/{id}` | GET | District deep-dive with stations, weather, and decadal hydrograph |
| `/api/map/geojson` | GET | 75-district GeoJSON enriched with live risk categories |
| `/api/map/stations` | GET | GeoJSON FeatureCollection of 1,140+ monitoring wells |
| `/api/alerts` | GET | Active early-warning alerts (filter by severity/district) |
| `/api/predict` | POST | What-if machine learning prediction with 95% confidence bounds |
| `/api/data-sources` | GET | Real-time status of connected government APIs |
| `/api/reports/district/{id}?format=csv` | GET | Downloadable CSV diagnostic station report |

---

## 📊 Discovered & Verified Data Sources

| Source | Provider | Verified Endpoint | Status |
|---|---|---|---|
| **ISRO Bhuvan OGC WMS** | NRSC / ISRO | `https://bhuvan-vec3.nrsc.gov.in/bhuvan/ows` | **VERIFIED ACTIVE** (3,581 Layers) |
| **Dynamic GWRA Assessment** | CGWB / UP GWD | `https://cgwb.gov.in/en/gwra-reports` | **VERIFIED ACTIVE** (All 75 Districts) |
| **National Hydrograph Network** | CGWB Northern Region | `https://cgwb.gov.in/cgwb-northern-region` | **VERIFIED ACTIVE** (1,140+ Stations) |
| **National Water Data Portal** | NWIC / India-WRIS | `https://indiawris.gov.in/` | **VERIFIED ACTIVE** |
| **IMD Weather Gateway** | IMD | `https://api.imd.gov.in/api/v1/` | **AUTH REQUIRED** (HTTP 401 documented) |
| **Open-Meteo & ERA5 Reanalysis** | Open-Meteo / Copernicus | `https://api.open-meteo.com/v1/forecast` | **VERIFIED ACTIVE** (No-auth, 9km grid) |
| **NASA POWER Agroclimatology** | NASA Langley | `https://power.larc.nasa.gov/api/` | **VERIFIED ACTIVE** |
| **Administrative Boundaries** | Survey of India / DataMeet | `data/geospatial/uttar_pradesh_districts.geojson` | **VERIFIED ACTIVE** (75 Districts GeoJSON) |

---

## 📜 License & Citation
Developed under Open Government Data License (India) and MIT Open Source License. Grounded in datasets published by the Central Ground Water Board, Ministry of Jal Shakti, and Indian Space Research Organisation (ISRO).
