import urllib.request
import urllib.error
import xml.etree.ElementTree as ET
import os

endpoints = [
    ("Bhuvan Vec1 WMS", "https://bhuvan-vec1.nrsc.gov.in/bhuvan/wms?service=WMS&request=GetCapabilities&version=1.1.1"),
    ("Bhuvan Vec2 WMS", "https://bhuvan-vec2.nrsc.gov.in/bhuvan/wms?service=WMS&request=GetCapabilities&version=1.1.1"),
    ("Bhuvan Raster WMS", "https://bhuvan-raster.nrsc.gov.in/bhuvan/wms?service=WMS&request=GetCapabilities&version=1.1.1"),
    ("Bhuvan Global WMS", "https://bhuvan.nrsc.gov.in/bhuvan/wms?service=WMS&request=GetCapabilities&version=1.1.1")
]

os.makedirs("data/geospatial/bhuvan", exist_ok=True)

for name, url in endpoints:
    print(f"Checking {name}...")
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            content_type = resp.headers.get("Content-Type", "")
            data = resp.read()
            print(f"  [OK] Status 200, Content-Type: {content_type}, Size: {len(data)} bytes")
            # Parse XML and find layers
            try:
                root = ET.fromstring(data)
                layers = []
                for layer_node in root.findall(".//Layer"):
                    name_node = layer_node.find("Name")
                    title_node = layer_node.find("Title")
                    if name_node is not None and name_node.text:
                        layers.append((name_node.text, title_node.text if title_node is not None else ""))
                print(f"  Discovered {len(layers)} layers!")
                # Print first 20 layers
                for lyr_name, lyr_title in layers[:15]:
                    print(f"    - {lyr_name}: {lyr_title}")
                
                # Check for UP, groundwater, LULC, water, drainage
                keywords = ["up", "uttar", "ground", "water", "lulc", "drainage", "river", "district", "boundary"]
                relevant = [l for l in layers if any(k in l[0].lower() or k in l[1].lower() for k in keywords)]
                print(f"  Relevant layers matching keywords: {len(relevant)}")
                for lyr_name, lyr_title in relevant[:10]:
                    print(f"    * {lyr_name} -> {lyr_title}")

                # Save GetCapabilities XML for registry
                fname = name.lower().replace(" ", "_") + "_capabilities.xml"
                with open(os.path.join("data/geospatial/bhuvan", fname), "wb") as f:
                    f.write(data)
            except Exception as pe:
                print(f"  XML parsing note: {pe}")
    except Exception as e:
        print(f"  [FAILED/BLOCKED]: {e}")
