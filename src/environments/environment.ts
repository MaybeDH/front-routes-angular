export const environment = {
  baseUrl: 'https://backend-routes-production.up.railway.app/api',
  wsUrl: 'https://backend-routes-production.up.railway.app',
  mapTileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  osrmBaseUrl: 'https://router.project-osrm.org',
  defaultMapCenter: { lat: -17.3895, lng: -66.1568 }, // Cochabamba
  defaultMapZoom: 13,
  validationRadiusMeters: 100,
  syncIntervalMs: 30000, // 30 segundos
  version: '1.0.0', // version del frontend, para mostrar en el footer
};
