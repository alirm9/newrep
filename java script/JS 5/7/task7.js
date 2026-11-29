'use strict';

const PRIMARY_KEY = '6f220445f8e640b2ac0b154635ab5b93';
const SECONDARY_KEY = '4432af82fe6c4a57a123810b89f87666';

// Destination: Karaportti 2, Espoo
const SCHOOL_COORDS = {
  lat: 60.22417,
  lon: 24.75873,
  name: 'Karaportti 2, Espoo'
};

// Initialize Leaflet map centered on Helsinki/Espoo
const map = L.map('map').setView([60.2055, 24.6559], 11);
L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
  attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
  maxZoom: 19
}).addTo(map);

// Layer group to clear previous routes and markers on new searches
const routeLayer = L.layerGroup().addTo(map);

const form = document.querySelector('#route-form');
const addressInput = document.querySelector('#address');
const tripInfo = document.querySelector('#trip-info');

// Helper wrapper to try primary key first and fall back to secondary key on 401/403/429
async function fetchWithKeyFallback(url, options = {}) {
  const keys = [PRIMARY_KEY, SECONDARY_KEY];

  for (let i = 0; i < keys.length; i++) {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        'digitransit-subscription-key': keys[i]
      }
    });

    if (response.ok) return response;

    // If rate-limited or unauthorized and secondary key hasn't been tried yet, retry
    if ((response.status === 401 || response.status === 403 || response.status === 429) && i === 0) {
      continue;
    }

    throw new Error(`API request failed with status ${response.status}`);
  }
}

// 1. Convert street address to coordinates using Digitransit Geocoding API
async function getCoordinates(address) {
  const url = `https://api.digitransit.fi/geocoding/v1/search?text=${encodeURIComponent(address)}&size=1`;
  const response = await fetchWithKeyFallback(url);
  const data = await response.json();

  if (!data.features || data.features.length === 0) {
    throw new Error('Address not found.');
  }

  // GeoJSON returns [lon, lat]
  const [lon, lat] = data.features[0].geometry.coordinates;
  const label = data.features[0].properties.label;
  return { lat, lon, label };
}

// 2. Fetch route itinerary using Digitransit Routing GraphQL API
async function getRoute(origin, destination) {
  const graphqlQuery = `
    {
      plan(
        from: { lat: ${origin.lat}, lon: ${origin.lon} }
        to: { lat: ${destination.lat}, lon: ${destination.lon} }
        numItineraries: 1
      ) {
        itineraries {
          startTime
          endTime
          legs {
            mode
            legGeometry {
              points
            }
          }
        }
      }
    }
  `;

  const response = await fetchWithKeyFallback('https://api.digitransit.fi/routing/v2/hsl/gtfs/v1', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query: graphqlQuery })
  });

  const result = await response.json();

  const itineraries = result.data?.plan?.itineraries;
  if (!itineraries || itineraries.length === 0) {
    throw new Error('No route found between these locations.');
  }

  return itineraries[0];
}

// Helper to format Unix timestamp (ms) to HH:MM
function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString('fi-FI', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

// 3. Handle form submission and draw route on map
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const addressText = addressInput.value.trim();
  if (!addressText) return;

  tripInfo.textContent = 'Searching route...';
  routeLayer.clearLayers();

  try {
    const startLocation = await getCoordinates(addressText);
    const itinerary = await getRoute(startLocation, SCHOOL_COORDS);

    // Display overall start and end time only
    const startStr = formatTime(itinerary.startTime);
    const endStr = formatTime(itinerary.endTime);
    tripInfo.textContent = `From: ${startLocation.label} | Start: ${startStr} — Arrival at Karaportti 2: ${endStr}`;

    // Add start and destination markers
    L.marker([startLocation.lat, startLocation.lon])
      .bindPopup(`<b>Start:</b> ${startLocation.label}`)
      .addTo(routeLayer);

    L.marker([SCHOOL_COORDS.lat, SCHOOL_COORDS.lon])
      .bindPopup(`<b>Destination:</b> ${SCHOOL_COORDS.name}`)
      .addTo(routeLayer);

    // HSL official transit mode colors
    const modeColors = {
      WALK: '#9ca3af',   // Grey dashed
      BUS: '#007ac9',    // HSL Blue
      RAIL: '#8c4799',   // Commuter Train Purple
      SUBWAY: '#ff6319', // Metro Orange
      TRAM: '#00985f'    // Tram Green
    };

    // Draw each leg using L.Polyline.fromEncoded
    const allPolylines = [];
    for (const leg of itinerary.legs) {
      const color = modeColors[leg.mode] || '#007ac9';
      const polyline = L.Polyline.fromEncoded(leg.legGeometry.points, {
        color: color,
        weight: 5,
        dashArray: leg.mode === 'WALK' ? '6, 8' : null
      }).addTo(routeLayer);

      allPolylines.push(polyline);
    }

    // Zoom map to fit the entire route
    if (allPolylines.length > 0) {
      const group = L.featureGroup(allPolylines);
      map.fitBounds(group.getBounds(), { padding: [30, 30] });
    }
  } catch (error) {
    console.error(error);
    tripInfo.textContent = `Error: ${error.message}`;
  }
});