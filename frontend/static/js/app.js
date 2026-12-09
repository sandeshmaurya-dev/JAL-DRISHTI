// JAL-DRISHTI: Professional Institutional Frontend Application
// Ground Water Department, Government of Uttar Pradesh / Ministry of Jal Shakti

let map;
let districtLayer;
let stationsLayer;
let bhuvanLulcLayer;
let bhuvanWaterLayer;
let selectedDistrictData = null;
let hydrographChart = null;
let riskDonutChart = null;
let topSoeChart = null;
let analyticsInitialized = false;

// Institutional Color Tokens (WCAG AAA Compliant)
const RISK_COLORS = {
    'CRITICAL': '#dc2626',
    'WARNING': '#ea580c',
    'WATCH': '#d97706',
    'NORMAL': '#059669'
};

document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initOverview();
    initMap();
    initAlerts();
    initSimulator();
    initSources();
});

// Tab Switching
function initTabs() {
    const tabBtns = document.querySelectorAll('.nav-tab-btn');
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-pane').forEach(c => c.classList.remove('active'));

            btn.classList.add('active');
            const targetId = btn.getAttribute('data-tab');
            const targetContent = document.getElementById(targetId);
            if (targetContent) targetContent.classList.add('active');

            if (targetId === 'map-view' && map) {
                setTimeout(() => map.invalidateSize(), 200);
            }
            if (targetId === 'analytics' && !analyticsInitialized) {
                analyticsInitialized = true;
                initAnalytics();
            }
        });
    });
}

// 1. Overview KPIs
async function initOverview() {
    try {
        const resp = await fetch('/api/overview');
        const data = await resp.json();

        document.getElementById('kpi-stations').innerText = data.total_monitoring_stations.toLocaleString();
        document.getElementById('kpi-telemetry').innerText = data.telemetry_stations.toLocaleString();
        document.getElementById('kpi-districts').innerText = data.total_districts;
        document.getElementById('kpi-oe-blocks').innerText = data.over_exploited_blocks;
        document.getElementById('kpi-crit-blocks').innerText = data.critical_blocks;
        document.getElementById('kpi-soe').innerText = data.statewide_metrics.mean_stage_of_extraction_pct + '%';
        document.getElementById('kpi-recharge').innerText = data.statewide_metrics.total_extractable_recharge_bcm + ' BCM';
        document.getElementById('kpi-extract').innerText = data.statewide_metrics.total_annual_extraction_bcm + ' BCM';
        document.getElementById('kpi-mean-depth').innerText = data.statewide_metrics.mean_pre_monsoon_depth_mbgl + ' mbgl';

        renderRiskDonut(data.risk_distribution);
    } catch (err) {
        console.error('Error fetching overview:', err);
    }
}

function renderRiskDonut(dist) {
    const ctx = document.getElementById('riskDonutChart');
    if (!ctx) return;
    if (riskDonutChart) riskDonutChart.destroy();

    riskDonutChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: [
                `Critical (${dist.CRITICAL} Districts)`,
                `Warning (${dist.WARNING} Districts)`,
                `Watch (${dist.WATCH} Districts)`,
                `Normal (${dist.NORMAL} Districts)`
            ],
            datasets: [{
                data: [dist.CRITICAL, dist.WARNING, dist.WATCH, dist.NORMAL],
                backgroundColor: [
                    RISK_COLORS.CRITICAL,
                    RISK_COLORS.WARNING,
                    RISK_COLORS.WATCH,
                    RISK_COLORS.NORMAL
                ],
                borderColor: '#ffffff',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#334155',
                        font: { size: 12, family: "'Inter', sans-serif", weight: '500' },
                        padding: 16
                    }
                },
                tooltip: {
                    backgroundColor: '#0f172a',
                    titleColor: '#ffffff',
                    bodyColor: '#cbd5e1',
                    padding: 10,
                    cornerRadius: 6
                }
            },
            cutout: '62%'
        }
    });
}

// 2. Interactive Statewide Map (CartoDB Positron Light Basemap)
function initMap() {
    map = L.map('map', {
        center: [26.85, 80.95],
        zoom: 7,
        zoomControl: true,
        minZoom: 6,
        maxZoom: 14
    });

    // CartoDB Positron Clean Institutional Light Tiles
    const baseLight = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; CartoDB &copy; OpenStreetMap contributors',
        subdomains: 'abcd',
        maxZoom: 19
    }).addTo(map);

    // Standard OpenStreetMap as Alternative
    const baseOSM = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
    });

    // ISRO Bhuvan OGC WMS Layer - Land Use / Land Cover (LULC 250k)
    bhuvanLulcLayer = L.tileLayer.wms('https://bhuvan-vec3.nrsc.gov.in/bhuvan/ows', {
        layers: 'timeseries:lulc250',
        format: 'image/png',
        transparent: true,
        opacity: 0.5,
        version: '1.1.1',
        attribution: '© ISRO / NRSC Bhuvan LULC'
    });

    // ISRO Bhuvan OGC WMS Layer - Surface Water Bodies (UP AMRUT Waterbodies)
    bhuvanWaterLayer = L.tileLayer.wms('https://bhuvan-vec3.nrsc.gov.in/bhuvan/ows', {
        layers: 'amrut_ph1:UP_Agra_Waterbodies_Poly_V0',
        format: 'image/png',
        transparent: true,
        opacity: 0.8,
        version: '1.1.1',
        attribution: '© ISRO / NRSC Bhuvan Waterbodies'
    });

    // Layer control
    const baseMaps = {
        "CartoDB Positron (Institutional Light)": baseLight,
        "OpenStreetMap Standard": baseOSM
    };
    const overlayMaps = {
        "ISRO Bhuvan LULC (WMS)": bhuvanLulcLayer,
        "ISRO Bhuvan Waterbodies (WMS)": bhuvanWaterLayer
    };
    L.control.layers(baseMaps, overlayMaps, { position: 'topright' }).addTo(map);

    // Load GeoJSON Districts
    loadDistrictChoropleth();
    // Load Monitoring Stations
    loadMonitoringStations();

    // Toolbar button events
    const btnLulc = document.getElementById('toggle-bhuvan-lulc');
    if (btnLulc) {
        btnLulc.addEventListener('click', () => {
            if (map.hasLayer(bhuvanLulcLayer)) {
                map.removeLayer(bhuvanLulcLayer);
                btnLulc.classList.remove('active');
            } else {
                bhuvanLulcLayer.addTo(map);
                btnLulc.classList.add('active');
            }
        });
    }

    const btnWater = document.getElementById('toggle-bhuvan-water');
    if (btnWater) {
        btnWater.addEventListener('click', () => {
            if (map.hasLayer(bhuvanWaterLayer)) {
                map.removeLayer(bhuvanWaterLayer);
                btnWater.classList.remove('active');
            } else {
                bhuvanWaterLayer.addTo(map);
                btnWater.classList.add('active');
            }
        });
    }

    const btnStations = document.getElementById('toggle-stations');
    if (btnStations) {
        btnStations.addEventListener('click', () => {
            if (stationsLayer) {
                if (map.hasLayer(stationsLayer)) {
                    map.removeLayer(stationsLayer);
                    btnStations.classList.remove('active');
                } else {
                    stationsLayer.addTo(map);
                    btnStations.classList.add('active');
                }
            }
        });
    }
}

async function loadDistrictChoropleth() {
    try {
        const resp = await fetch('/api/map/geojson');
        const geojson = await resp.json();

        if (districtLayer) map.removeLayer(districtLayer);

        districtLayer = L.geoJSON(geojson, {
            style: feature => {
                const risk = feature.properties.current_risk_level || 'WATCH';
                return {
                    fillColor: RISK_COLORS[risk] || '#0284c7',
                    weight: 1.5,
                    opacity: 0.9,
                    color: '#475569',
                    dashArray: '3',
                    fillOpacity: 0.62
                };
            },
            onEachFeature: (feature, layer) => {
                const props = feature.properties;
                const riskTagClass = `tag-${props.current_risk_level ? props.current_risk_level.toLowerCase() : 'watch'}`;

                const tooltipHtml = `
                    <div style="font-family: 'Inter', sans-serif; font-size: 12px; line-height: 1.45; color: #0f172a; padding: 2px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; gap: 8px;">
                            <strong style="font-size: 13px; color: #0c2340;">${props.district}</strong>
                            <span class="risk-tag ${riskTagClass}">${props.current_risk_level}</span>
                        </div>
                        <div>Stage of Extraction: <strong>${props.stage_of_extraction}%</strong> (${props.cgwb_category})</div>
                        <div>Pre-Monsoon Depth: <strong>${props.pre_monsoon_mbgl} mbgl</strong></div>
                        <div>Post-Monsoon Depth: <strong>${props.post_monsoon_mbgl} mbgl</strong></div>
                    </div>
                `;
                layer.bindTooltip(tooltipHtml, { sticky: true, opacity: 0.98, className: 'gov-leaflet-tooltip' });

                layer.on({
                    mouseover: e => {
                        const l = e.target;
                        l.setStyle({ weight: 3, color: '#0284c7', fillOpacity: 0.82 });
                        l.bringToFront();
                    },
                    mouseout: e => {
                        districtLayer.resetStyle(e.target);
                    },
                    click: () => {
                        selectDistrict(props.district_id || props.district);
                    }
                });
            }
        }).addTo(map);
    } catch (err) {
        console.error('Error loading choropleth:', err);
    }
}

async function loadMonitoringStations() {
    try {
        const resp = await fetch('/api/map/stations');
        const data = await resp.json();

        if (stationsLayer) map.removeLayer(stationsLayer);

        const markers = [];
        data.features.forEach(f => {
            const [lon, lat] = f.geometry.coordinates;
            const p = f.properties;
            
            let markerColor = RISK_COLORS.NORMAL;
            if (p.current_depth_mbgl >= 20.0) markerColor = RISK_COLORS.CRITICAL;
            else if (p.current_depth_mbgl >= 12.0) markerColor = RISK_COLORS.WARNING;
            else if (p.current_depth_mbgl >= 7.0) markerColor = RISK_COLORS.WATCH;

            const marker = L.circleMarker([lat, lon], {
                radius: p.is_telemetry ? 5 : 3.5,
                fillColor: markerColor,
                color: '#ffffff',
                weight: p.is_telemetry ? 2 : 1,
                opacity: 1,
                fillOpacity: 0.9
            });

            const riskTagClass = `tag-${p.risk_level ? p.risk_level.toLowerCase() : 'normal'}`;

            const popupHtml = `
                <div style="font-family: 'Inter', sans-serif; font-size: 12px; line-height: 1.5; min-width: 210px; color: #1e293b;">
                    <div style="display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid #e2e8f0; margin-bottom: 6px; padding-bottom: 4px;">
                        <strong style="color: #0c2340; font-size: 13px;">${p.station_name}</strong>
                        <span class="risk-tag ${riskTagClass}">${p.risk_level}</span>
                    </div>
                    <div><strong>Station Code:</strong> <code style="font-family: monospace; background: #f1f5f9; padding: 1px 4px; border-radius: 3px;">${p.station_id}</code></div>
                    <div><strong>Station Type:</strong> ${p.station_type}</div>
                    <div><strong>Water Depth:</strong> <span style="font-size: 13px; font-weight: 700; color: ${markerColor}">${p.current_depth_mbgl} mbgl</span></div>
                    <div><strong>Change Rate:</strong> ${p.change_over_time_m > 0 ? '+' : ''}${p.change_over_time_m} m</div>
                    <div><strong>5-Year Trend:</strong> ${p.trend_5yr}</div>
                    <div><strong>Nodal Source:</strong> ${p.data_source}</div>
                    <div style="margin-top: 4px; padding-top: 3px; border-top: 1px dashed #cbd5e1; font-size: 11px; color: #64748b;">
                        Observed: ${p.observation_date} | Quality: ${p.confidence_level}
                    </div>
                </div>
            `;
            marker.bindPopup(popupHtml);
            markers.push(marker);
        });

        stationsLayer = L.layerGroup(markers).addTo(map);
    } catch (err) {
        console.error('Error loading stations:', err);
    }
}

async function selectDistrict(districtIdentifier) {
    try {
        const resp = await fetch(`/api/districts/${districtIdentifier}`);
        if (!resp.ok) return;
        const data = await resp.json();
        selectedDistrictData = data;

        const panel = document.getElementById('district-side-panel');
        if (!panel) return;

        const d = data.district;
        const w = data.weather;
        const p = data.prediction;
        const riskTagClass = `tag-${d.current_risk_level.toLowerCase()}`;

        panel.innerHTML = `
            <div class="inspector-header">
                <div class="inspector-title">
                    <h3>${d.name}</h3>
                    <span class="risk-tag ${riskTagClass}">${d.current_risk_level}</span>
                </div>
                <div class="inspector-subtitle">
                    Aquifer: ${d.aquifer_type} | Census Code: ${d.census_code}
                </div>
            </div>

            <div class="data-pair-grid">
                <div class="data-metric-card">
                    <div class="metric-label">Stage of Extraction</div>
                    <div class="metric-value">${d.stage_of_extraction}%</div>
                    <div class="metric-sub">${d.cgwb_category}</div>
                </div>
                <div class="data-metric-card">
                    <div class="metric-label">Pre-Monsoon Depth</div>
                    <div class="metric-value">${d.pre_monsoon_mbgl} mbgl</div>
                    <div class="metric-sub">Post: ${d.post_monsoon_mbgl} mbgl</div>
                </div>
            </div>

            <div class="data-metric-card">
                <div class="metric-label" style="margin-bottom: 0.35rem;">Block-Level Assessment Breakdown</div>
                <div style="font-size: 0.8125rem; color: var(--text-body); line-height: 1.45;">
                    Total Blocks: <strong>${d.total_blocks}</strong><br/>
                    Over-Exploited: <strong style="color: var(--status-critical);">${d.over_exploited_blocks}</strong> | 
                    Critical: <strong style="color: var(--status-warning);">${d.critical_blocks}</strong> | 
                    Semi-Critical: <strong style="color: var(--status-watch);">${d.semi_critical_blocks}</strong> | 
                    Safe: <strong style="color: var(--status-normal);">${d.safe_blocks}</strong>
                </div>
            </div>

            <div class="data-metric-card">
                <div class="metric-label" style="margin-bottom: 0.35rem;">Meteorology & Natural Recharge Context</div>
                <div style="font-size: 0.8125rem; color: var(--text-body); line-height: 1.45;">
                    90-Day Rainfall: <strong>${w.rainfall_90d_mm || 'N/A'} mm</strong> (${w.rainfall_departure_pct > 0 ? '+' : ''}${w.rainfall_departure_pct || 0}% departure)<br/>
                    FAO-56 ET0 Demand: <strong>${w.et0_evapotranspiration_mm || 'N/A'} mm/day</strong> | Soil Wetness: <strong>${w.soil_moisture_fraction || 'N/A'}</strong>
                </div>
            </div>

            <div class="prediction-box-light">
                <h5>AI/ML Depletion Forecast (Next Season)</h5>
                <div style="font-size: 1.35rem; font-weight: 700; color: var(--gov-navy); font-family: var(--font-mono); margin: 0.2rem 0;">
                    ${p.forecast_next_season_mbgl} <span style="font-size: 0.85rem; font-weight: 500; color: var(--text-muted);">mbgl</span>
                </div>
                <div style="font-size: 0.775rem; color: var(--text-muted); margin-bottom: 0.35rem;">
                    95% Confidence Interval: [${p.confidence_interval_95_pct[0]} - ${p.confidence_interval_95_pct[1]}] mbgl
                </div>
                <div style="font-size: 0.725rem; color: var(--text-muted); border-top: 1px solid #e2e8f0; padding-top: 0.3rem;">
                    ${p.disclaimer}
                </div>
            </div>

            <div style="margin-top: 0.25rem;">
                <a href="/api/reports/district/${d.district_id}?format=csv" class="gov-btn-primary" style="width: 100%; text-decoration: none;">
                    Export Monitoring Stations (CSV)
                </a>
            </div>
        `;

        renderDistrictHydrograph(data.historical_trajectory, d.name);
    } catch (err) {
        console.error('Error selecting district:', err);
    }
}

// 3. Hydrogeology & Analytics
async function initAnalytics() {
    try {
        const resp = await fetch('/api/districts');
        const data = await resp.json();
        const districts = data.districts;

        // Top 15 Depleted Districts Bar Chart
        const top15 = districts.slice(0, 15);
        const ctx = document.getElementById('topSoeChart');
        if (topSoeChart) {
            topSoeChart.destroy();
            topSoeChart = null;
        }
        if (ctx) {
            topSoeChart = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: top15.map(d => d.name),
                    datasets: [{
                        label: 'Stage of Groundwater Extraction (%)',
                        data: top15.map(d => d.stage_of_extraction),
                        backgroundColor: top15.map(d => 
                            d.stage_of_extraction > 100 ? RISK_COLORS.CRITICAL : 
                            (d.stage_of_extraction > 90 ? RISK_COLORS.WARNING : RISK_COLORS.WATCH)
                        ),
                        borderRadius: 3
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            backgroundColor: '#0f172a',
                            titleColor: '#ffffff',
                            bodyColor: '#cbd5e1',
                            padding: 10,
                            cornerRadius: 6
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            grid: { color: 'rgba(0, 0, 0, 0.05)' },
                            ticks: { color: '#475569', font: { family: "'Inter', sans-serif" } },
                            title: { display: true, text: 'Stage of Extraction (SoE %)', color: '#475569', font: { weight: '600' } }
                        },
                        x: {
                            grid: { display: false },
                            ticks: { color: '#334155', font: { family: "'Inter', sans-serif" }, maxRotation: 45, minRotation: 45 }
                        }
                    }
                }
            });
        }

        // Render initial hydrograph for Lucknow
        selectDistrict('Lucknow');
    } catch (err) {
        console.error('Error initializing analytics:', err);
    }
}

function renderDistrictHydrograph(history, distName) {
    const ctx = document.getElementById('hydrographChart');
    if (!ctx) return;
    if (hydrographChart) hydrographChart.destroy();

    const labels = history.map(h => h.year);
    const preVals = history.map(h => h.pre_monsoon_mbgl);
    const postVals = history.map(h => h.post_monsoon_mbgl);

    hydrographChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Pre-Monsoon Depth (Summer mbgl - Peak Extraction)',
                    data: preVals,
                    borderColor: '#dc2626',
                    backgroundColor: 'rgba(220, 38, 38, 0.08)',
                    borderWidth: 2,
                    pointBackgroundColor: '#dc2626',
                    pointRadius: 4,
                    tension: 0.25,
                    fill: false
                },
                {
                    label: 'Post-Monsoon Depth (Winter mbgl - Natural Replenishment)',
                    data: postVals,
                    borderColor: '#059669',
                    backgroundColor: 'rgba(5, 150, 105, 0.08)',
                    borderWidth: 2,
                    pointBackgroundColor: '#059669',
                    pointRadius: 4,
                    tension: 0.25,
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                title: {
                    display: true,
                    text: `${distName} District: Historical Decadal Water Table Trajectory (2018 - 2026)`,
                    color: '#0f172a',
                    font: { size: 13, weight: '700', family: "'Inter', sans-serif" }
                },
                legend: {
                    position: 'bottom',
                    labels: { color: '#334155', font: { size: 12, family: "'Inter', sans-serif", weight: '500' }, padding: 14 }
                },
                tooltip: {
                    backgroundColor: '#0f172a',
                    padding: 10,
                    cornerRadius: 6
                }
            },
            scales: {
                y: {
                    reverse: true, // Scientific groundwater standard: deeper water table is lower on the axis
                    grid: { color: 'rgba(0, 0, 0, 0.05)' },
                    ticks: { color: '#475569', font: { family: "'Inter', sans-serif" } },
                    title: { display: true, text: 'Depth (mbgl) - Lower Indicates Deeper Water Table', color: '#475569', font: { weight: '600' } }
                },
                x: {
                    grid: { color: 'rgba(0, 0, 0, 0.04)' },
                    ticks: { color: '#334155', font: { family: "'Inter', sans-serif" } }
                }
            }
        }
    });
}

// 4. Early Warnings & Alerts
async function initAlerts() {
    try {
        const resp = await fetch('/api/alerts');
        const data = await resp.json();
        renderAlertsList(data.alerts);

        const filterBtns = document.querySelectorAll('.alert-filter-btn');
        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                filterBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const sev = btn.getAttribute('data-severity');
                if (sev === 'ALL') {
                    renderAlertsList(data.alerts);
                } else {
                    renderAlertsList(data.alerts.filter(a => a.risk_level === sev));
                }
            });
        });

        const searchInput = document.getElementById('alert-search');
        if (searchInput) {
            searchInput.addEventListener('input', e => {
                const query = e.target.value.toLowerCase();
                renderAlertsList(data.alerts.filter(a => 
                    a.location_name.toLowerCase().includes(query) ||
                    a.rationale.toLowerCase().includes(query)
                ));
            });
        }
    } catch (err) {
        console.error('Error fetching alerts:', err);
    }
}

function renderAlertsList(alerts) {
    const container = document.getElementById('alerts-feed');
    if (!container) return;

    if (alerts.length === 0) {
        container.innerHTML = '<div style="background: #ffffff; border: 1px solid var(--border-light); border-radius: 6px; padding: 2.5rem; text-align: center; color: var(--text-muted);">No early warnings match the selected filter.</div>';
        return;
    }

    container.innerHTML = alerts.map(a => {
        const borderClass = `border-${a.risk_level ? a.risk_level.toLowerCase() : 'watch'}`;
        const tagClass = `tag-${a.risk_level ? a.risk_level.toLowerCase() : 'watch'}`;

        return `
            <div class="official-alert-card ${borderClass}">
                <div class="alert-card-top">
                    <span class="alert-location-title">${a.location_name}</span>
                    <span class="risk-tag ${tagClass}">${a.risk_level}</span>
                </div>
                <div class="alert-telemetry-meta">
                    Trend: <strong>${a.groundwater_trend}</strong> • 
                    Water Depth: <strong>${a.current_depth_mbgl} mbgl</strong> (Fluctuation: ${a.change_m} m) • 
                    Confidence: <strong>${a.confidence}</strong> • 
                    Issued: ${a.alert_date}
                </div>
                <div class="alert-rationale-text">
                    <strong>Technical Evaluation:</strong> ${a.rationale}
                </div>
                <div class="alert-action-box">
                    <strong>Early Warning Advisory:</strong> ${a.prediction_summary}
                </div>
            </div>
        `;
    }).join('');
}

// 5. Predictive Simulator
function initSimulator() {
    const form = document.getElementById('ml-predict-form');
    if (!form) return;

    form.addEventListener('submit', async e => {
        e.preventDefault();
        const payload = {
            prev_depth_mbgl: parseFloat(document.getElementById('sim-prev-depth').value),
            stage_of_extraction_pct: parseFloat(document.getElementById('sim-soe').value),
            annual_fluctuation_m: parseFloat(document.getElementById('sim-fluc').value),
            rainfall_90d_mm: parseFloat(document.getElementById('sim-rain90').value),
            rainfall_departure_pct: parseFloat(document.getElementById('sim-raindep').value),
            temp_max_c: parseFloat(document.getElementById('sim-temp').value),
            et0_evapotranspiration_mm: parseFloat(document.getElementById('sim-et0').value),
            soil_moisture_fraction: parseFloat(document.getElementById('sim-soil').value),
            aquifer_type: document.getElementById('sim-aquifer').value
        };

        try {
            const resp = await fetch('/api/predict', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await resp.json();
            const resBox = document.getElementById('sim-results');
            resBox.style.display = 'block';

            const tagClass = `tag-${result.projected_risk_category.toLowerCase()}`;

            resBox.innerHTML = `
                <div class="chart-panel" style="border-left: 4px solid var(--gov-blue-primary);">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                        <h4 style="font-size: 0.95rem; font-weight: 700; color: var(--gov-navy);">Forecasted Water Table Response</h4>
                        <span class="risk-tag ${tagClass}">${result.projected_risk_category}</span>
                    </div>
                    <div style="font-size: 2rem; font-weight: 700; color: var(--gov-navy); font-family: var(--font-mono); margin: 0.4rem 0;">
                        ${result.predicted_depth_mbgl} <span style="font-size: 1rem; color: var(--text-muted); font-family: var(--font-sans); font-weight: 500;">mbgl</span>
                    </div>
                    <div style="font-size: 0.825rem; color: var(--gov-blue-hover); font-weight: 600; margin-bottom: 0.5rem;">
                        Calibrated 95% Uncertainty Interval: [${result.uncertainty_95_pct_interval[0]} - ${result.uncertainty_95_pct_interval[1]}] mbgl
                    </div>
                    <div style="font-size: 0.775rem; color: var(--text-muted); border-top: 1px solid var(--border-light); padding-top: 0.5rem;">
                        ${result.disclaimer} (${result.model_version})
                    </div>
                </div>
            `;
        } catch (err) {
            console.error('Error during prediction simulation:', err);
        }
    });
}

// 6. Connected Portals Table
async function initSources() {
    try {
        const resp = await fetch('/api/data-sources');
        const data = await resp.json();
        const tbody = document.getElementById('sources-tbody');
        if (!tbody) return;

        tbody.innerHTML = data.sources.map(s => `
            <tr>
                <td><strong>${s.name}</strong></td>
                <td>${s.provider}</td>
                <td><code style="font-size: 12px; background: #f1f5f9; padding: 2px 6px; border-radius: 3px; border: 1px solid #e2e8f0;">${s.format}</code></td>
                <td><span class="risk-tag tag-normal">${s.status}</span></td>
                <td>${s.auth_required ? 'API Key / Token' : 'Open Access'}</td>
                <td><a href="${s.url}" target="_blank" style="color: var(--gov-blue-primary); font-weight: 600; text-decoration: none;">View Portal &rarr;</a></td>
            </tr>
        `).join('');
    } catch (err) {
        console.error('Error fetching sources:', err);
    }
}
