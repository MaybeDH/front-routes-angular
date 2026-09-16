export const environment = {
  baseUrl: 'http://localhost:5000/api',
  wsUrl: 'http://localhost:5000',
  osrmBaseUrl: 'https://router.project-osrm.org',
  mapTileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  defaultMapCenter: { lat: -17.3895, lng: -66.1568 }, // Cochabamba
  defaultMapZoom: 13,
  validationRadiusMeters: 100,
  syncIntervalMs: 30000,
};
