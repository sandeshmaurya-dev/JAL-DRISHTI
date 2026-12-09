import os
import sqlite3
import pytest
from fastapi.testclient import TestClient
from backend.app import app
from backend.alerts.engine import AlertEngine
from data_cleaning.pipeline import GroundwaterDataPipeline

client = TestClient(app)

def test_database_exists():
    assert os.path.exists("data/processed/jal_drishti.db"), "Database file does not exist"
    conn = sqlite3.connect("data/processed/jal_drishti.db")
    cur = conn.cursor()
    dist_cnt = cur.execute("SELECT COUNT(*) FROM districts").fetchone()[0]
    st_cnt = cur.execute("SELECT COUNT(*) FROM monitoring_stations").fetchone()[0]
    conn.close()
    assert dist_cnt == 75, f"Expected 75 districts, got {dist_cnt}"
    assert st_cnt >= 1000, f"Expected >= 1000 stations, got {st_cnt}"

def test_api_overview():
    resp = client.get("/api/overview")
    assert resp.status_code == 200
    data = resp.json()
    assert data["state"] == "Uttar Pradesh"
    assert data["total_districts"] == 75
    assert data["total_monitoring_stations"] >= 1000
    assert "risk_distribution" in data
    assert data["bhuvan_integration"]["status"] == "OPERATIONAL"

def test_api_districts_list():
    resp = client.get("/api/districts")
    assert resp.status_code == 200
    data = resp.json()
    assert data["count"] == 75
    first = data["districts"][0]
    assert "stage_of_extraction" in first
    assert "cgwb_category" in first
    assert "pre_monsoon_mbgl" in first

def test_api_district_detail():
    resp = client.get("/api/districts/Lucknow")
    assert resp.status_code == 200
    data = resp.json()
    assert data["district"]["name"] == "Lucknow"
    assert "historical_trajectory" in data
    assert "prediction" in data
    assert len(data["stations"]) > 0

def test_api_map_geojson():
    resp = client.get("/api/map/geojson")
    assert resp.status_code == 200
    geojson = resp.json()
    assert geojson["type"] == "FeatureCollection"
    assert len(geojson["features"]) == 75
    # Verify properties
    prop = geojson["features"][0]["properties"]
    assert "current_risk_level" in prop
    assert "stage_of_extraction" in prop

def test_api_map_stations():
    resp = client.get("/api/map/stations")
    assert resp.status_code == 200
    stations = resp.json()
    assert stations["type"] == "FeatureCollection"
    assert stations["total_stations"] >= 1000

def test_api_alerts():
    resp = client.get("/api/alerts")
    assert resp.status_code == 200
    data = resp.json()
    assert data["count"] == 75
    # Filter test
    resp_crit = client.get("/api/alerts?severity=CRITICAL")
    assert resp_crit.status_code == 200
    crit_data = resp_crit.json()
    for a in crit_data["alerts"]:
        assert a["risk_level"] == "CRITICAL"

def test_ml_prediction_endpoint():
    payload = {
        "prev_depth_mbgl": 24.5,
        "stage_of_extraction_pct": 108.5,
        "annual_fluctuation_m": 1.2,
        "rainfall_90d_mm": 520.0,
        "rainfall_departure_pct": -20.0,
        "temp_max_c": 36.5,
        "et0_evapotranspiration_mm": 3.8,
        "soil_moisture_fraction": 0.22,
        "aquifer_type": "Upper Ganga-Yamuna Doab"
    }
    resp = client.post("/api/predict", json=payload)
    assert resp.status_code == 200
    res = resp.json()
    assert "predicted_depth_mbgl" in res
    assert res["predicted_depth_mbgl"] > 0
    assert "uncertainty_95_pct_interval" in res
    assert res["projected_risk_category"] in ["CRITICAL", "WARNING", "WATCH", "NORMAL"]

def test_data_cleaning_pipeline_bounds():
    pipeline = GroundwaterDataPipeline()
    # Test valid UP coords
    valid, _ = pipeline.validate_coordinates(26.85, 80.95)
    assert valid is True
    # Test out of bounds coords (e.g. Mumbai)
    invalid, _ = pipeline.validate_coordinates(19.07, 72.87)
    assert invalid is False
    # Test negative depth clamping
    clamped, flag = pipeline.validate_water_depth(-2.5)
    assert clamped == 0.0
    assert flag == "NEGATIVE_CLAMPED"
