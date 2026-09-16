export interface RouteManeuver {
  type: string;
  location: [number, number]; // [lng, lat]
}

export interface RouteStep {
  distance: number;
  duration: number;
  instruction: string;
  name: string;
  maneuver: RouteManeuver;
}

export interface RouteLeg {
  distance: number;
  duration: number;
  steps: RouteStep[];
}

export interface RouteGeometry {
  distance: number;
  duration: number;
  geometry: string; // polyline encoded OSRM
  legs: RouteLeg[];
}// models/route/route-geometry.model.ts

export interface RouteManeuver {
  type: string;
  location: [number, number]; // [lng, lat]
}

export interface RouteStep {
  distance: number;
  duration: number;
  instruction: string;
  name: string;
  maneuver: RouteManeuver;
}

export interface RouteLeg {
  distance: number;
  duration: number;
  steps: RouteStep[];
}

export interface RouteGeometry {
  distance: number;
  duration: number;
  geometry: string; // polyline encoded OSRM
  legs: RouteLeg[];
}