import {
  GeoPoint,
  MapViewOptions,
} from '../../shared/components/maps/map-provider/map-provider';

export const COCHABAMBA_CENTER: GeoPoint = { lat: -17.3895, lng: -66.1568 };

export const DEFAULT_MAP_OPTIONS: MapViewOptions = {
  center: COCHABAMBA_CENTER,
  zoom: 13,
};
export const GEOJSON_LAT_INDEX = 1;
export const GEOJSON_LNG_INDEX = 0;
