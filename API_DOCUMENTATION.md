# JAL-DRISHTI: API Documentation
## Comprehensive Technical Specifications for Groundwater, Meteorological, and Geospatial APIs

This document describes the API endpoints, query interfaces, payload schemas, and authentication models integrated into the JAL-DRISHTI platform for Uttar Pradesh groundwater intelligence.

---

## 1. ISRO Bhuvan OGC Web Map Service (WMS) API

### Endpoint Specification
- **Base Service URL:** `https://bhuvan-vec3.nrsc.gov.in/bhuvan/ows`
- **Alternative Nodes:** `https://bhuvan-vec1.nrsc.gov.in/bhuvan/ows`, `https://bhuvan-vec2.nrsc.gov.in/bhuvan/ows`
- **Protocol:** OGC WMS (1.1.1 and 1.3.0 standard)
- **Authentication:** None for public GetMap and GetCapabilities queries
- **HTTP Method:** `GET`

### Key OGC Request Operations

#### A. GetCapabilities (Catalog Discovery)
```http
GET /bhuvan/ows?service=WMS&version=1.1.1&request=GetCapabilities HTTP/1.1
Host: bhuvan-vec3.nrsc.gov.in
User-Agent: JAL-DRISHTI/1.0
```
**Response:** XML document detailing 3,581 layers, spatial bounding boxes (EPSG:4326), and supported raster formats (`image/png`, `image/jpeg`).

#### B. GetMap (Layer Tile Rendering)
```http
GET /bhuvan/ows?service=WMS&version=1.1.1&request=GetMap&layers={LAYER_NAME}&styles=&bbox={MINX,MINY,MAXX,MAXY}&width={WIDTH}&height={HEIGHT}&srs=EPSG:4326&format=image/png&transparent=true HTTP/1.1
Host: bhuvan-vec3.nrsc.gov.in
```

### Verified Layers for Uttar Pradesh
| Layer Identifier | Description | Spatial Resolution / Scale |
|---|---|---|
| `timeseries:lulc250` | Land Use / Land Cover Pan-India Multi-temporal | 1:250,000 |
| `amrut_ph1:UP_Agra_Waterbodies_Poly_V0` | Surface Water Bodies Polygons (Agra) | High Resolution (1:4,000) |
| `amrut_ph1:UP_Allahabad_Waterbodies_Poly_V0` | Surface Water Bodies Polygons (Prayagraj) | High Resolution (1:4,000) |
| `amrut_ph1:UP_Bareilly_Waterbodies_Poly_V0` | Surface Water Bodies Polygons (Bareilly) | High Resolution (1:4,000) |
| `amrut_ph1:UP_Lucknow_Waterbodies_Poly_V0` | Surface Water Bodies Polygons (Lucknow) | High Resolution (1:4,000) |
| `amrut_ph1:UP_Varanasi_Waterbodies_Poly_V0` | Surface Water Bodies Polygons (Varanasi) | High Resolution (1:4,000) |

### Leaflet Frontend Integration Example
```javascript
// ISRO Bhuvan Waterbodies WMS Layer
const bhuvanWaterbodies = L.tileLayer.wms('https://bhuvan-vec3.nrsc.gov.in/bhuvan/ows', {
    layers: 'amrut_ph1:UP_Agra_Waterbodies_Poly_V0',
    format: 'image/png',
    transparent: true,
    version: '1.1.1',
    attribution: '© ISRO / NRSC Bhuvan'
});

// ISRO Bhuvan Land Use Land Cover (LULC) Layer
const bhuvanLULC = L.tileLayer.wms('https://bhuvan-vec3.nrsc.gov.in/bhuvan/ows', {
    layers: 'timeseries:lulc250',
    format: 'image/png',
    transparent: true,
    opacity: 0.65,
    version: '1.1.1',
    attribution: '© ISRO / NRSC Bhuvan'
});
```

---

## 2. Open-Meteo Weather & Climate Reanalysis API

### Endpoint Specification
- **Base Forecast URL:** `https://api.open-meteo.com/v1/forecast`
- **Base Historical Archive URL:** `https://archive-api.open-meteo.com/v1/archive`
- **Authentication:** None required for public open access
- **HTTP Method:** `GET`
- **Data Granularity:** 0.1° (~9 km grid), Hourly & Daily aggregates

### Parameters
| Parameter | Type | Required | Description | Example |
|---|---|---|---|---|
| `latitude` | Float | Yes | Latitude in decimal degrees | `26.8467` (Lucknow) |
| `longitude` | Float | Yes | Longitude in decimal degrees | `80.9462` (Lucknow) |
| `daily` | String | Yes | Comma-separated list of daily meteorological variables | `precipitation_sum,temperature_2m_max,et0_fao_evapotranspiration` |
| `timezone` | String | Yes | Timezone for day boundary alignment | `Asia/Kolkata` |
| `start_date` | String | For Archive | Start date (YYYY-MM-DD) | `2024-01-01` |
| `end_date` | String | For Archive | End date (YYYY-MM-DD) | `2024-12-31` |
| `forecast_days` | Integer | For Forecast | Number of forecast days (1-16) | `7` |

### Sample Request
```http
GET /v1/forecast?latitude=26.8467&longitude=80.9462&daily=precipitation_sum,temperature_2m_max,temperature_2m_min,et0_fao_evapotranspiration&timezone=Asia%2FKolkata&forecast_days=7 HTTP/1.1
Host: api.open-meteo.com
```

### Sample Response (JSON)
```json
{
  "latitude": 26.85,
  "longitude": 80.95,
  "generationtime_ms": 0.42,
  "utc_offset_seconds": 19800,
  "timezone": "Asia/Kolkata",
  "timezone_abbreviation": "IST",
  "elevation": 128.0,
  "daily_units": {
    "time": "iso8601",
    "precipitation_sum": "mm",
    "temperature_2m_max": "°C",
    "temperature_2m_min": "°C",
    "et0_fao_evapotranspiration": "mm"
  },
  "daily": {
    "time": ["2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26"],
    "precipitation_sum": [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0],
    "temperature_2m_max": [25.9, 26.7, 26.4, 24.1, 24.7, 24.3, 24.6],
    "temperature_2m_min": [12.2, 12.8, 11.9, 10.5, 11.2, 10.8, 11.0],
    "et0_fao_evapotranspiration": [2.87, 2.93, 2.99, 2.89, 2.75, 2.51, 2.63]
  }
}
```

---

## 3. India Meteorological Department (IMD) API

### Endpoint Specification
- **Base URL:** `https://api.imd.gov.in/api/v1/`
- **Developer Gateway:** `https://api.imd.gov.in/public/index.php`
- **Authentication:** JWT Bearer Token (`Authorization: Bearer <TOKEN>`) or Query Key
- **Rate Limit:** Managed per registered application and IP whitelisting
- **HTTP Method:** `GET`

### Primary Endpoints
| Endpoint | Method | Description | Tested Status |
|---|---|---|---|
| `/districtrainfall` | GET | Current and cumulative rainfall for districts | `401 Unauthorized` without registered credentials |
| `/districtrainfall?id={DIST_ID}` | GET | District-specific rainfall time-series | `401 Unauthorized` without credentials |
| `/districtnowcast` | GET | Real-time weather radar nowcasts (3-hourly) | `401 Unauthorized` without credentials |
| `/districtwarnings` | GET | Severe weather warnings and colour codes | `401 Unauthorized` without credentials |

### Authentication Protocol
1. Register account at `https://api.imd.gov.in/public/register.php`.
2. Generate API Consumer Key & Secret.
3. Obtain Bearer Token via token grant:
```bash
curl -X POST "https://api.imd.gov.in/oauth/token" \
     -H "Content-Type: application/x-www-form-urlencoded" \
     -d "grant_type=client_credentials&client_id=YOUR_CLIENT_ID&client_secret=YOUR_CLIENT_SECRET"
```
4. Query endpoints with header: `Authorization: Bearer <JWT_ACCESS_TOKEN>`.
5. Configuration in JAL-DRISHTI: Configured in `.env` as `IMD_API_KEY` and `IMD_CLIENT_SECRET`. If credentials are not present, JAL-DRISHTI automatically activates the high-resolution Open-Meteo & NASA POWER meteorological connector without interrupting service.

---

## 4. National Water Informatics Centre (NWIC) & India-WRIS API

### Endpoint Specification
- **Base Portal URL:** `https://indiawris.gov.in/wris/`
- **Telemetric API Services:** `https://www.nwdp.nwic.gov.in/`
- **Protocol:** RESTful HTTPS JSON / CSV Export
- **Data Streams:**
  1. *DWLR Groundwater Telemetry:* Six-hourly water depth below ground level (`mbgl`) and water table elevation.
  2. *Manual Monitoring Stations:* Pre-monsoon (May) and Post-monsoon (November) quarterly observations.
  3. *Station Metadata:* Unique Station Code, District, Block, Latitude, Longitude, Aquifer Type.

### Sample Station Telemetry Record
```json
{
  "station_code": "UP_LKO_0042",
  "station_name": "Bakshi Ka Talab DWLR",
  "district": "Lucknow",
  "block": "Bakshi Ka Talab",
  "latitude": 27.0215,
  "longitude": 80.9124,
  "sensor_type": "Digital Water Level Recorder (DWLR)",
  "aquifer_type": "Central Ganga Alluvial Plain (Unconfined)",
  "timestamp": "2026-11-20T12:00:00+05:30",
  "water_depth_mbgl": 14.82,
  "temperature_celsius": 22.4,
  "battery_voltage": 3.65,
  "data_quality_flag": "VALID"
}
```

---

## 5. NASA POWER Agroclimatology API

### Endpoint Specification
- **Base URL:** `https://power.larc.nasa.gov/api/temporal/daily/point`
- **Authentication:** None required
- **HTTP Method:** `GET`
- **Output Formats:** JSON, CSV

### Parameters
```http
GET /api/temporal/daily/point?parameters=PRECTOTCORR,T2M,RH2M,GWETROOT&community=AG&longitude=80.9462&latitude=26.8467&start=20240101&end=20241231&format=JSON HTTP/1.1
Host: power.larc.nasa.gov
```

### Parameter Definitions
- `PRECTOTCORR`: MERRA-2 bias-corrected total precipitation ($mm/day$)
- `T2M`: Daily mean air temperature at 2 meters above ground ($^\circ C$)
- `RH2M`: Daily relative humidity at 2 meters ($pct$)
- `GWETROOT`: Root-zone soil wetness profile ($fraction\ [0-1]$)

---

## 6. JAL-DRISHTI Internal REST API (FastAPI Backend)

The JAL-DRISHTI platform exposes a high-performance RESTful API powering frontend dashboards, mobile clients, and downstream automated alert notification jobs.

### Endpoints Overview

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/overview` | Statewide UP metrics: total stations, districts monitored, risk level counts, last sync |
| `GET` | `/api/districts` | List of all 75 districts with current risk level, SoE %, recharge, extraction, trend |
| `GET` | `/api/districts/{district_id}` | Detailed district profile: blocks, monitoring wells, historical series, rainfall vs depth correlation |
| `GET` | `/api/stations` | GeoJSON FeatureCollection of all groundwater monitoring wells with latest mbgl and status |
| `GET` | `/api/map/choropleth` | GeoJSON of UP 75 district boundaries enriched with live groundwater stress metrics |
| `GET` | `/api/alerts` | Active early-warning alerts with filtering by severity (`NORMAL`, `WATCH`, `WARNING`, `CRITICAL`) |
| `POST` | `/api/alerts/evaluate` | Trigger automated statewide alert evaluation engine across all districts and stations |
| `POST` | `/api/predict` | Generate predictive groundwater level estimate using trained ML ensemble for given features |
| `GET` | `/api/weather/{district_id}` | 7-day meteorological forecast, rolling rainfall sums (7, 30, 60, 90 days), and ET0 |
| `GET` | `/api/sources/status` | Real-time health status, telemetry counters, and latency of connected data pipelines |
| `GET` | `/api/reports/district/{district_id}` | Exportable tabular analytical report (CSV / JSON) |
