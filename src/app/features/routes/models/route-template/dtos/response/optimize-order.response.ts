export interface OptimizeOrderStop {
  stopId: string;
  waypointId: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  currentOrder: number;
  newOrder: number;
  moved: boolean;
}

export interface OptimizeOrderResponse {
  executionId?: string;
  templateId?: string;
  distance: number;
  duration: number;
  orderedIndices: number[];
  geometry: string;
  hasChanges: boolean;
  stops: OptimizeOrderStop[];
}