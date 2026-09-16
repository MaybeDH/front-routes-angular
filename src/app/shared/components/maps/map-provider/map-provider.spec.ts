import { destinationPoint, haversineDistance } from '../../../../core/services/geolocation.service';
import { GeoPoint, MarkerIcon, expandGeoBounds } from './map-provider';
import { circlePolygon, iconOffset, toDashArray } from './maplibre-map-provider';

/**
 * Estas pruebas cubren la aritmética del puerto y del adaptador de MapLibre:
 * las conversiones que, si están mal, no rompen el build ni tiran un error —
 * simplemente dibujan mal. Son puras, así que se verifican sin navegador.
 */

const COCHABAMBA: GeoPoint = { lat: -17.3895, lng: -66.1568 };

describe('expandGeoBounds', () => {
  it('devuelve las dos esquinas expandidas en la proporción pedida', () => {
    const corners = expandGeoBounds(
      [
        { lat: 0, lng: 0 },
        { lat: 1, lng: 1 },
      ],
      0.4,
    );

    expect(corners).toEqual([
      { lat: -0.4, lng: -0.4 },
      { lat: 1.4, lng: 1.4 },
    ]);
  });

  it('expande en proporción al tamaño de la caja, no en grados fijos', () => {
    const [southWest, northEast] = expandGeoBounds(
      [
        { lat: 10, lng: 20 },
        { lat: 10.5, lng: 21 },
      ],
      0.5,
    );

    // Alto 0.5 → colchón 0.25; ancho 1 → colchón 0.5.
    expect(southWest.lat).toBeCloseTo(9.75, 10);
    expect(northEast.lat).toBeCloseTo(10.75, 10);
    expect(southWest.lng).toBeCloseTo(19.5, 10);
    expect(northEast.lng).toBeCloseTo(21.5, 10);
  });

  it('no falla sin puntos', () => {
    expect(expandGeoBounds([], 0.4)).toEqual([]);
  });
});

describe('toDashArray', () => {
  // MapLibre mide los guiones en múltiplos del ancho de línea; el puerto los
  // declara en píxeles. Sin dividir, cada patrón sale `weight` veces más largo.
  it('convierte píxeles a múltiplos del ancho de línea', () => {
    expect(toDashArray('6 4', 2)).toEqual([3, 2]);
  });

  it('acepta el separador con coma que usa SVG', () => {
    const [dash, gap] = toDashArray('8, 8', 3);

    expect(dash).toBeCloseTo(8 / 3, 10);
    expect(gap).toBeCloseTo(8 / 3, 10);
  });

  it('descarta fragmentos que no son números', () => {
    expect(toDashArray('4  6', 1)).toEqual([4, 6]);
  });
});

describe('iconOffset', () => {
  const icon = (
    size: [number, number],
    anchor: [number, number],
  ): MarkerIcon => ({ html: '', size, anchor });

  it('no desplaza un ícono anclado en su centro', () => {
    expect(iconOffset(icon([32, 32], [16, 16]))).toEqual([0, 0]);
  });

  it('sube un ícono anclado en su punta inferior', () => {
    // Pin clásico de 25x41 apoyado en la punta: su centro queda 20.5px arriba.
    expect(iconOffset(icon([25, 41], [12, 41]))).toEqual([0.5, -20.5]);
  });
});

describe('circlePolygon', () => {
  it('cierra el anillo', () => {
    const ring = circlePolygon(COCHABAMBA, 100).geometry.coordinates[0];

    expect(ring[0]).toEqual(ring[ring.length - 1]);
  });

  it('deja todos los vértices al radio pedido, en metros reales', () => {
    const radiusMeters = 250;
    const ring = circlePolygon(COCHABAMBA, radiusMeters).geometry.coordinates[0];

    for (const [lng, lat] of ring) {
      const distance = haversineDistance(COCHABAMBA.lat, COCHABAMBA.lng, lat, lng);
      expect(distance).toBeCloseTo(radiusMeters, 3);
    }
  });

  it('mantiene el radio en metros lejos del ecuador, donde un grado mide menos', () => {
    const radiusMeters = 1000;
    const north: GeoPoint = { lat: 64.1466, lng: -21.9426 };
    const ring = circlePolygon(north, radiusMeters).geometry.coordinates[0];

    for (const [lng, lat] of ring) {
      expect(haversineDistance(north.lat, north.lng, lat, lng)).toBeCloseTo(radiusMeters, 3);
    }
  });
});

describe('destinationPoint', () => {
  it('es la inversa de haversineDistance', () => {
    const meters = 500;
    const destination = destinationPoint(COCHABAMBA.lat, COCHABAMBA.lng, meters, 90);

    expect(
      haversineDistance(COCHABAMBA.lat, COCHABAMBA.lng, destination.lat, destination.lng),
    ).toBeCloseTo(meters, 6);
  });

  it('el rumbo 0 va al norte y el 180 al sur', () => {
    const north = destinationPoint(COCHABAMBA.lat, COCHABAMBA.lng, 1000, 0);
    const south = destinationPoint(COCHABAMBA.lat, COCHABAMBA.lng, 1000, 180);

    expect(north.lat).toBeGreaterThan(COCHABAMBA.lat);
    expect(south.lat).toBeLessThan(COCHABAMBA.lat);
    expect(north.lng).toBeCloseTo(COCHABAMBA.lng, 10);
  });
});
