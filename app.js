/* ============================================================
   GeoScope — App Logic
   MapLibre Globe · Choropleth · Style Switcher · AI Panel
   ============================================================ */

// ── Map Styles ──────────────────────────────────────────────
const MAP_STYLES = {
  default: 'https://demotiles.maplibre.org/style.json',
  satellite: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  terrain: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
  minimal: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json'
};

let currentStyle = 'default';

// ── Choropleth color ramps per style ────────────────────────


// ── Sample GeoJSON (simplified Thailand regions) ────────────


// ── Calculate stats ─────────────────────────────────────────
function updateStats() {
  const vals = SAMPLE_GEOJSON.features.map(f => f.properties.value);
  document.getElementById('stat-regions').textContent = vals.length;
  document.getElementById('stat-avg').textContent = (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1);
  document.getElementById('stat-max').textContent = Math.max(...vals);
  document.getElementById('stat-coverage').textContent = '78.4%';
}

// ── Map Init ────────────────────────────────────────────────
const map = new maplibregl.Map({
  container: 'map',
  style: MAP_STYLES.default,
  center: [100.5, 13.5],
  zoom: 2.5,
  pitch: 20,
  bearing: 0,
  antialias: true,
  attributionControl: false
});

// Navigation controls
map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'bottom-left');

// ── Globe Projection + Fog ──────────────────────────────────
map.on('load', () => {

  // Enable globe projection
  if (map.setProjection) {
    map.setProjection({ type: 'globe' });
  }

  // Atmosphere / fog
  if (map.setFog) {
    map.setFog({
      'color': 'rgb(14, 15, 17)',
      'high-color': 'rgb(30, 74, 53)',
      'horizon-blend': 0.04,
      'space-color': 'rgb(8, 9, 11)',
      'star-intensity': 0.15
    });
  }

  // Add choropleth layers
  addChoroplethLayers();

  // Update stats panel
  updateStats();

  // Start auto-spin
  startAutoSpin();
});

// ── Choropleth Layers ───────────────────────────────────────
function addChoroplethLayers() {
  const ramp = COLOR_RAMPS[currentStyle] || COLOR_RAMPS.default;

  // Source
  if (!map.getSource('regions')) {
    map.addSource('regions', {
      type: 'geojson',
      data: SAMPLE_GEOJSON
    });
  }

  // Fill layer
  if (!map.getLayer('choropleth-fill')) {
    map.addLayer({
      id: 'choropleth-fill',
      type: 'fill',
      source: 'regions',
      paint: {
        'fill-color': [
          'interpolate', ['linear'], ['get', 'value'],
          0, ramp[0],
          33, ramp[1],
          66, ramp[2],
          100, ramp[3]
        ],
        'fill-opacity': 0.85
      }
    });
  }

  // Outline layer
  if (!map.getLayer('choropleth-outline')) {
    map.addLayer({
      id: 'choropleth-outline',
      type: 'line',
      source: 'regions',
      paint: {
        'line-color': '#4ade80',
        'line-opacity': 0.2,
        'line-width': 1
      }
    });
  }

  // Click → popup
  map.on('click', 'choropleth-fill', (e) => {
    if (!e.features.length) return;
    const f = e.features[0];
    new maplibregl.Popup({ offset: 12, closeButton: true })
      .setLngLat(e.lngLat)
      .setHTML(`
        <div class="popup-name">${f.properties.name}</div>
        <div class="popup-value">${f.properties.value}</div>
      `)
      .addTo(map);
  });

  // Hover cursor
  map.on('mouseenter', 'choropleth-fill', () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', 'choropleth-fill', () => { map.getCanvas().style.cursor = ''; });
}

// Re-add layers after style change
function reAddLayers() {
  const ramp = COLOR_RAMPS[currentStyle] || COLOR_RAMPS.default;

  map.addSource('regions', {
    type: 'geojson',
    data: SAMPLE_GEOJSON
  });

  map.addLayer({
    id: 'choropleth-fill',
    type: 'fill',
    source: 'regions',
    paint: {
      'fill-color': [
        'interpolate', ['linear'], ['get', 'value'],
        0, ramp[0],
        33, ramp[1],
        66, ramp[2],
        100, ramp[3]
      ],
      'fill-opacity': 0.85
    }
  });

  map.addLayer({
    id: 'choropleth-outline',
    type: 'line',
    source: 'regions',
    paint: {
      'line-color': '#4ade80',
      'line-opacity': 0.2,
      'line-width': 1
    }
  });
}


// ── Style Switcher ──────────────────────────────────────────
const switcherBtns = document.querySelectorAll('.style-btn');

switcherBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const style = btn.dataset.style;

    // Skip disabled buttons
    if (btn.classList.contains('disabled')) return;
    if (style === currentStyle) return;

    // Update UI
    switcherBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    currentStyle = style;

    // Change map style
    map.setStyle(MAP_STYLES[style]);

    // Re-add layers after style loads
    map.once('styledata', () => {
      // Re-apply globe projection
      if (map.setProjection) {
        map.setProjection({ type: 'globe' });
      }
      if (map.setFog) {
        map.setFog({
          'color': 'rgb(14, 15, 17)',
          'high-color': 'rgb(30, 74, 53)',
          'horizon-blend': 0.04,
          'space-color': 'rgb(8, 9, 11)',
          'star-intensity': 0.15
        });
      }
      reAddLayers();
    });
  });
});

// ── Layer Toggles ───────────────────────────────────────────
document.querySelectorAll('.layer-toggle').forEach(toggle => {
  toggle.addEventListener('click', () => {
    const pill = toggle.querySelector('.toggle-pill');
    const layer = pill.dataset.layer;
    pill.classList.toggle('active');

    const isActive = pill.classList.contains('active');

    if (layer === 'choropleth') {
      if (map.getLayer('choropleth-fill')) {
        map.setLayoutProperty('choropleth-fill', 'visibility', isActive ? 'visible' : 'none');
      }
    }
    if (layer === 'boundaries') {
      if (map.getLayer('choropleth-outline')) {
        map.setLayoutProperty('choropleth-outline', 'visibility', isActive ? 'visible' : 'none');
      }
    }
  });
});

// ── AI Panel ────────────────────────────────────────────────
const aiPanel = document.getElementById('ai-panel');
const aiToggle = document.getElementById('ai-toggle');
const aiClose = document.getElementById('ai-panel-close');
const aiInput = document.getElementById('ai-input');
const aiSendBtn = document.getElementById('ai-send');
const aiChat = document.getElementById('ai-chat');
const sidebarOpen = document.getElementById('nav-ai-open');

function toggleAIPanel() {
  aiPanel.classList.toggle('open');
}

aiToggle.addEventListener('click', toggleAIPanel);
aiClose.addEventListener('click', toggleAIPanel);
sidebarOpen.addEventListener('click', toggleAIPanel);

// Mock AI responses
const AI_RESPONSES = [
  "The Southern Region shows the highest value at 100, indicating peak activity in that area.",
  "The Northern Region has the lowest index at 35. This could correlate with lower population density.",
  "Across all 6 regions, the average value is 59.7 — above the median threshold of 50.",
  "The Central Region (value 88) and Northeastern Region (value 62) combined cover the largest geographic area.",
  "Based on the current choropleth, there's a clear north-south gradient in the data distribution.",
  "The Eastern Region at 45 falls below the national average. Further investigation may reveal seasonal patterns."
];

let responseIdx = 0;

function sendMessage() {
  const text = aiInput.value.trim();
  if (!text) return;

  // User bubble
  const userDiv = document.createElement('div');
  userDiv.className = 'chat-bubble user';
  userDiv.textContent = text;
  aiChat.appendChild(userDiv);

  aiInput.value = '';

  // AI response (simulated delay)
  setTimeout(() => {
    const aiDiv = document.createElement('div');
    aiDiv.className = 'chat-bubble ai';
    aiDiv.innerHTML = `
      <div class="ai-avatar">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1.27A7 7 0 0 1 14 23h-4a7 7 0 0 1-6.73-4H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z"/>
          <circle cx="9.5" cy="15.5" r="1"/>
          <circle cx="14.5" cy="15.5" r="1"/>
        </svg>
      </div>
      <div class="ai-bubble-content">${AI_RESPONSES[responseIdx % AI_RESPONSES.length]}</div>
    `;
    aiChat.appendChild(aiDiv);
    aiChat.scrollTop = aiChat.scrollHeight;
    responseIdx++;
  }, 600);

  aiChat.scrollTop = aiChat.scrollHeight;
}

aiSendBtn.addEventListener('click', sendMessage);
aiInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendMessage();
});
