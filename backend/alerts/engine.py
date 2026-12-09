import datetime
import json
import logging
import sqlite3
import os

class AlertEngine:
    """Evaluates multi-factor groundwater risk and generates detailed, location-specific 
    early warnings with non-technical rationales, recent rainfall context, and confidence ratings."""

    def __init__(self, db_path="data/processed/jal_drishti.db"):
        self.db_path = db_path

    def evaluate_all(self):
        conn = sqlite3.connect(self.db_path)
        cur = conn.cursor()

        # Retrieve districts with their weather and hydrogeology
        districts = cur.execute("""
            SELECT d.district_id, d.name, d.stage_of_extraction, d.cgwb_category,
                   d.aquifer_type, d.pre_monsoon_mbgl, d.post_monsoon_mbgl,
                   w.rainfall_30d_mm, w.rainfall_90d_mm, w.rainfall_departure_pct,
                   d.total_blocks, d.over_exploited_blocks, d.critical_blocks
            FROM districts d
            LEFT JOIN weather_observations w ON d.district_id = w.district_id
        """).fetchall()

        alerts = []
        alert_date = datetime.date.today().isoformat()

        # Clear old alerts before new run
        cur.execute("DELETE FROM alerts")

        for d in districts:
            (dist_id, name, soe, cgwb_cat, aquifer, pre_mbgl, post_mbgl,
             rain_30d, rain_90d, rain_dep, tot_blocks, oe_blocks, crit_blocks) = d

            # 1. Multi-factor evaluation logic
            # High Stage of Extraction (SoE) + Deep water table (>20 mbgl) or severe rain departure (< -20%)
            is_over_exploited = soe >= 100.0 or cgwb_cat == "Over-Exploited"
            is_critical_soe = soe >= 90.0 or cgwb_cat == "Critical"
            is_deep_table = pre_mbgl >= 20.0
            is_severe_rain_deficit = rain_dep is not None and rain_dep < -25.0
            is_moderate_rain_deficit = rain_dep is not None and rain_dep < -10.0

            if is_over_exploited or (is_critical_soe and is_deep_table) or (pre_mbgl >= 26.0):
                risk_level = "CRITICAL"
                trend = "Severely Declining"
                confidence = "High"
                prediction = "Severe groundwater stress projected. Natural recharge unable to offset current agricultural and urban draft rates."
                rationale = (f"Stage of groundwater extraction is {soe:.1f}% ({cgwb_cat}), with {oe_blocks} of {tot_blocks} blocks categorized as Over-Exploited. "
                             f"Average pre-monsoon water depth is {pre_mbgl:.1f} mbgl, indicating an acutely depleted unconfined aquifer. "
                             f"90-day rainfall departure is {rain_dep:+.1f}% vs normal.")
            elif is_critical_soe or is_deep_table or (soe >= 78.0 and is_moderate_rain_deficit):
                risk_level = "WARNING"
                trend = "Declining"
                confidence = "High" if soe > 85 else "Medium"
                prediction = "Continued groundwater stress is likely if pumping remains uncurtailed during the upcoming irrigation cycle."
                rationale = (f"Stage of extraction is {soe:.1f}% ({cgwb_cat}) with {crit_blocks} Critical blocks. "
                             f"Water table depth averages {pre_mbgl:.1f} mbgl. Seasonal rainfall deficit ({rain_dep:+.1f}%) reduces natural replenishment.")
            elif soe >= 70.0 or (pre_mbgl >= 12.0 and is_moderate_rain_deficit):
                risk_level = "WATCH"
                trend = "Mild Decline / Stable"
                confidence = "Medium"
                prediction = "Localized water table depression possible in intensive pumping pockets; monitor tubewell discharge."
                rationale = (f"Stage of extraction is {soe:.1f}% in {aquifer}. "
                             f"Water table depth is {pre_mbgl:.1f} mbgl. Rainfall received in past 90 days is {rain_90d:.1f} mm.")
            else:
                risk_level = "NORMAL"
                trend = "Stable / Rising"
                confidence = "High"
                prediction = "Aquifer storage remains within safe historical operating threshold."
                rationale = (f"Stage of extraction is {soe:.1f}% ({cgwb_cat}). "
                             f"Water depth is shallow to moderate ({pre_mbgl:.1f} mbgl), supported by adequate regional recharge in {aquifer}.")

            rain_summary = f"{rain_90d:.1f} mm in 90d ({rain_dep:+.1f}% vs normal)" if rain_90d else "Seasonal average"
            change_m = round(pre_mbgl - post_mbgl, 2)

            alert_id = f"ALT_{dist_id}_{alert_date.replace('-', '')}"
            alert_entry = {
                "alert_id": alert_id,
                "district_id": dist_id,
                "location_name": f"{name} District, Uttar Pradesh",
                "risk_level": risk_level,
                "groundwater_trend": trend,
                "current_depth_mbgl": pre_mbgl,
                "previous_depth_mbgl": post_mbgl,
                "change_m": change_m,
                "rainfall_condition": rain_summary,
                "prediction_summary": prediction,
                "rationale": rationale,
                "confidence": confidence,
                "alert_date": alert_date,
                "data_source": "CGWB GWRA Assessment & Open-Meteo Weather Stream"
            }
            alerts.append(alert_entry)

            cur.execute("""
                INSERT INTO alerts (
                    alert_id, district_id, location_name, risk_level, groundwater_trend,
                    current_depth_mbgl, previous_depth_mbgl, change_m, rainfall_condition,
                    prediction_summary, rationale, confidence, alert_date, data_source
                ) VALUES (
                    :alert_id, :district_id, :location_name, :risk_level, :groundwater_trend,
                    :current_depth_mbgl, :previous_depth_mbgl, :change_m, :rainfall_condition,
                    :prediction_summary, :rationale, :confidence, :alert_date, :data_source
                )
            """, alert_entry)

        # Update district current risk levels
        for a in alerts:
            cur.execute("UPDATE districts SET current_risk_level = ? WHERE district_id = ?", (a["risk_level"], a["district_id"]))

        conn.commit()
        conn.close()

        # Count summary
        counts = {"CRITICAL": 0, "WARNING": 0, "WATCH": 0, "NORMAL": 0}
        for a in alerts:
            counts[a["risk_level"]] += 1

        print(f"Generated {len(alerts)} statewide early warnings.")
        print(f"Risk breakdown: CRITICAL={counts['CRITICAL']}, WARNING={counts['WARNING']}, WATCH={counts['WATCH']}, NORMAL={counts['NORMAL']}")
        return alerts, counts

    def generate_notification_payload(self, alert_entry: dict, channel="telegram") -> dict:
        """Formats an alert into channel-specific payload (Telegram, Email, Webhook)."""
        emojis = {
            "CRITICAL": "[CRITICAL ALERT]",
            "WARNING": "[WARNING ALERT]",
            "WATCH": "[ADVISORY WATCH]",
            "NORMAL": "[NORMAL NOTICE]"
        }
        tag = emojis.get(alert_entry["risk_level"], "[ALERT]")

        if channel == "telegram":
            msg = (
                f"{tag} *JAL-DRISHTI GROUNDWATER ALERT*\n\n"
                f"*Location:* {alert_entry['location_name']}\n"
                f"*Risk Level:* {alert_entry['risk_level']}\n"
                f"*Groundwater Trend:* {alert_entry['groundwater_trend']}\n"
                f"*Current Water Depth:* {alert_entry['current_depth_mbgl']} mbgl\n"
                f"*Seasonal Fluctuation:* {alert_entry['change_m']} m drop\n"
                f"*Rainfall Condition:* {alert_entry['rainfall_condition']}\n"
                f"*Confidence:* {alert_entry['confidence']}\n\n"
                f"*Rationale:* {alert_entry['rationale']}\n\n"
                f"*Forecast Prediction:* {alert_entry['prediction_summary']}\n"
                f"_Source: {alert_entry['data_source']} | Date: {alert_entry['alert_date']}_"
            )
            return {"text": msg, "parse_mode": "Markdown"}
        elif channel == "email":
            subject = f"JAL-DRISHTI {alert_entry['risk_level']}: {alert_entry['location_name']}"
            html_body = f"""
            <div style="font-family: Arial, sans-serif; max-width: 600px; border: 1px solid #ccc; padding: 20px;">
                <h2 style="color: {'#d9534f' if alert_entry['risk_level']=='CRITICAL' else ('#f0ad4e' if alert_entry['risk_level']=='WARNING' else '#0275d8')};">
                    JAL-DRISHTI GROUNDWATER ALERT: {alert_entry['risk_level']}
                </h2>
                <p><strong>Location:</strong> {alert_entry['location_name']}</p>
                <p><strong>Current Measured Depth:</strong> {alert_entry['current_depth_mbgl']} meters below ground level (mbgl)</p>
                <p><strong>Groundwater Trend:</strong> {alert_entry['groundwater_trend']}</p>
                <p><strong>Rainfall Condition:</strong> {alert_entry['rainfall_condition']}</p>
                <p><strong>Evaluation Rationale:</strong> {alert_entry['rationale']}</p>
                <p><strong>Forecast Advisory:</strong> {alert_entry['prediction_summary']}</p>
                <hr>
                <p><small>Confidence: {alert_entry['confidence']} | Source: {alert_entry['data_source']}</small></p>
            </div>
            """
            return {"subject": subject, "html": html_body}
        return alert_entry

if __name__ == "__main__":
    engine = AlertEngine()
    alerts, counts = engine.evaluate_all()
    if alerts:
        sample = alerts[0]
        print("\n--- SAMPLE TELEGRAM NOTIFICATION ---")
        print(engine.generate_notification_payload(sample, channel="telegram")["text"])
