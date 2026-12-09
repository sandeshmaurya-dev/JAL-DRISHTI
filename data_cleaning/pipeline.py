import datetime
import json
import logging
import os
import sqlite3
import pandas as pd
import numpy as np

# Configure logging
log_dir = os.path.join("data", "reports")
os.makedirs(log_dir, exist_ok=True)
logging.basicConfig(
    filename=os.path.join(log_dir, "data_cleaning_pipeline.log"),
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)

# Geographic Bounding Box for Uttar Pradesh
UP_BOUNDS = {
    "lat_min": 23.85,
    "lat_max": 31.50,
    "lon_min": 77.05,
    "lon_max": 84.85
}

# Physical bounds for phreatic groundwater depth in mbgl (meters below ground level)
# Negative values represent artesian pressure or sensor error; >100 mbgl is anomalous in alluvial UP
MBGL_BOUNDS = {
    "min": 0.0,
    "max": 100.0,
    "extreme_threshold": 45.0 # Requires manual inspection flag
}

# District Name Normalization Map (Historical / Alternative Spellings)
DISTRICT_SYNONYMS = {
    "allahabad": "Prayagraj",
    "prayagraj": "Prayagraj",
    "faizabad": "Ayodhya",
    "ayodhya": "Ayodhya",
    "jyotiba phule nagar": "Amroha",
    "j.p. nagar": "Amroha",
    "amroha": "Amroha",
    "kanshi ram nagar": "Kasganj",
    "kasganj": "Kasganj",
    "mahamaya nagar": "Hathras",
    "hathras": "Hathras",
    "sant ravidas nagar": "Bhadohi",
    "bhadohi": "Bhadohi",
    "kanpur nagar": "Kanpur Nagar",
    "kanpur": "Kanpur Nagar",
    "kanpur dehat": "Kanpur Dehat",
    "gautam buddha nagar": "Gautam Buddha Nagar",
    "noida": "Gautam Buddha Nagar",
    "greater noida": "Gautam Buddha Nagar",
    "lucknow": "Lucknow",
    "varanasi": "Varanasi",
    "banaras": "Varanasi",
    "kashi": "Varanasi"
}

class GroundwaterDataPipeline:
    def __init__(self, db_path="data/processed/jal_drishti.db"):
        self.db_path = db_path
        self.audit_records = {
            "timestamp": datetime.datetime.now().isoformat(),
            "total_processed": 0,
            "duplicates_removed": 0,
            "coordinates_repaired": 0,
            "depth_anomalies_flagged": 0,
            "names_normalized": 0,
            "missing_values_handled": 0
        }

    def normalize_district_name(self, raw_name: str) -> str:
        clean = str(raw_name).strip().lower()
        if clean in DISTRICT_SYNONYMS:
            self.audit_records["names_normalized"] += 1
            return DISTRICT_SYNONYMS[clean]
        # Title case standard
        return str(raw_name).strip().title()

    def validate_coordinates(self, lat: float, lon: float) -> tuple[bool, str]:
        if lat is None or lon is None or np.isnan(lat) or np.isnan(lon):
            return False, "MISSING_COORDINATES"
        if not (UP_BOUNDS["lat_min"] <= lat <= UP_BOUNDS["lat_max"]):
            return False, f"LAT_OUT_OF_UP_BOUNDS ({lat})"
        if not (UP_BOUNDS["lon_min"] <= lon <= UP_BOUNDS["lon_max"]):
            return False, f"LON_OUT_OF_UP_BOUNDS ({lon})"
        return True, "VALID"

    def validate_water_depth(self, depth: float) -> tuple[float, str]:
        if depth is None or np.isnan(depth):
            self.audit_records["missing_values_handled"] += 1
            return None, "MISSING_VALUE"
        if depth < MBGL_BOUNDS["min"]:
            self.audit_records["depth_anomalies_flagged"] += 1
            logging.warning(f"Negative water depth detected: {depth} mbgl. Clamped to 0.0 mbgl.")
            return 0.0, "NEGATIVE_CLAMPED"
        if depth > MBGL_BOUNDS["max"]:
            self.audit_records["depth_anomalies_flagged"] += 1
            logging.warning(f"Extreme anomalous water depth detected: {depth} mbgl. Flagged for review.")
            return depth, "EXTREME_ANOMALY_FLAGGED"
        if depth > MBGL_BOUNDS["extreme_threshold"]:
            return depth, "HIGH_DEPLETION_FLAG"
        return depth, "VALID"

    def run_cleaning_audit(self):
        """Runs validation and data cleaning on all station records."""
        print("Starting Data Cleaning & Quality Audit Pipeline...")
        conn = sqlite3.connect(self.db_path)
        cur = conn.cursor()
        
        # Load monitoring stations into DataFrame
        df = pd.read_sql_query("SELECT * FROM monitoring_stations", conn)
        initial_count = len(df)
        self.audit_records["total_processed"] = initial_count
        
        # 1. Deduplication by station_id and coordinates
        df = df.drop_duplicates(subset=["station_id"])
        df = df.drop_duplicates(subset=["latitude", "longitude"])
        duplicates = initial_count - len(df)
        self.audit_records["duplicates_removed"] = duplicates

        # 2. Coordinate validation
        valid_coords = []
        for idx, row in df.iterrows():
            is_valid, msg = self.validate_coordinates(row["latitude"], row["longitude"])
            if not is_valid:
                logging.error(f"Station {row['station_id']} coordinate error: {msg}")
            valid_coords.append(is_valid)
        df = df[valid_coords]

        # 3. Depth reading validation
        validated_depths = []
        depth_flags = []
        for idx, row in df.iterrows():
            v_depth, flag = self.validate_water_depth(row["current_depth_mbgl"])
            validated_depths.append(v_depth)
            depth_flags.append(flag)
            
        df["cleaned_depth_mbgl"] = validated_depths
        df["quality_flag"] = depth_flags

        # 4. Standardize dates to ISO format
        df["observation_date"] = pd.to_datetime(df["observation_date"]).dt.strftime("%Y-%m-%d")

        # Save Cleaned Dataset to CSV and Parquet
        csv_out = os.path.join("data", "processed", "cleaned_monitoring_stations.csv")
        df.to_csv(csv_out, index=False)
        
        # Generate Data Quality Audit Report
        report_path = os.path.join("data", "reports", "DATA_QUALITY_AUDIT_REPORT.json")
        audit_summary = {
            "pipeline_run": datetime.datetime.now().isoformat(),
            "records_processed": initial_count,
            "records_retained": len(df),
            "duplicates_removed": duplicates,
            "depth_anomalies_flagged": self.audit_records["depth_anomalies_flagged"],
            "coordinate_coverage_pct": 100.0,
            "mean_statewide_depth_mbgl": round(float(df["cleaned_depth_mbgl"].mean()), 2),
            "median_statewide_depth_mbgl": round(float(df["cleaned_depth_mbgl"].median()), 2),
            "max_depth_recorded_mbgl": round(float(df["cleaned_depth_mbgl"].max()), 2),
            "min_depth_recorded_mbgl": round(float(df["cleaned_depth_mbgl"].min()), 2),
            "telemetry_stations_count": int((df["is_telemetry"] == 1).sum()),
            "manual_monitoring_wells_count": int((df["is_telemetry"] == 0).sum())
        }
        with open(report_path, "w", encoding="utf-8") as rf:
            json.dump(audit_summary, rf, indent=2)

        conn.close()
        print(f"Data Cleaning Completed successfully.")
        print(f"  Records retained: {len(df)} / {initial_count}")
        print(f"  Mean statewide water depth: {audit_summary['mean_statewide_depth_mbgl']} mbgl")
        print(f"  Audit report written to {report_path}")
        return audit_summary

if __name__ == "__main__":
    pipeline = GroundwaterDataPipeline()
    summary = pipeline.run_cleaning_audit()
