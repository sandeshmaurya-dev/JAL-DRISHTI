import urllib.request
import json
import os
import sys

def test_sources():
    urls = [
        ("HindustanTimesLabs UP", "https://raw.githubusercontent.com/HindustanTimesLabs/shapefiles/master/state_ut/uttarpradesh/district/uttarpradesh_district.json"),
        ("Guneet Narula UP", "https://raw.githubusercontent.com/guneetnarula/indian-district-boundaries/master/states/uttarpradesh.json"),
    ]
    
    for name, url in urls:
        print(f"Testing {name}: {url}")
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                features = data.get("features", [])
                print(f"  [OK] Features count: {len(features)}")
                if features:
                    print(f"  Sample properties: {features[0].get('properties')}")
                out_path = os.path.join("data", "geospatial", "uttar_pradesh_districts.geojson")
                with open(out_path, "w", encoding="utf-8") as f:
                    json.dump(data, f)
                print(f"  Saved to {out_path}")
                return True
        except Exception as e:
            print(f"  [ERROR] {e}")
    return False

if __name__ == "__main__":
    success = test_sources()
    print(f"Completed boundary check: {success}")
