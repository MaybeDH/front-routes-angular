import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { MapContainer } from '../map-container/map-container';
import { RtButton } from '../../rt-button/rt-button';
import { LucideAngularModule, ChevronDown, ChevronUp, Info, MapPin, X } from 'lucide-angular';
import { DecimalPipe } from '@angular/common';
import { ToastService } from '../../../../core/services/toast.service';

export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * Selector de ubicación geográfica sobre un mapa Leaflet.
 *
 * - El mapa se carga con `@defer (when dialogOpen())` para que Leaflet no esté
 *   en el bundle inicial: solo se descarga cuando el usuario abre el diálogo.
 * - GPS opcional mediante la Geolocation API del navegador.
 * - Emite `locationSelected` en cada cambio y `locationCleared` al borrar.
 */
@Component({
  selector: 'app-location-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MapContainer, RtButton, LucideAngularModule, DecimalPipe],
  templateUrl: './location-picker.html',
})
export class LocationPicker {
  // ── Inputs / Outputs ───────────────────────────────────────────────────────

  readonly initialLocation = input<LatLng | null>(null);
  readonly locationSelected = output<LatLng>();
  readonly locationCleared = output<void>();

  // ── Estado interno ─────────────────────────────────────────────────────────

  protected readonly selectedLocation = signal<LatLng | null>(null);
  protected readonly locationConfirmed = signal(false);
  protected readonly showHelp = signal(false);
  protected readonly gpsLoading = signal(false);
  protected readonly gpsError = signal<string | null>(null);
  /** Controla `@defer (when dialogOpen())` en el template. */
  protected readonly dialogOpen = signal(false);

  // ── Computed ───────────────────────────────────────────────────────────────

  protected readonly initialCenter = computed((): L.LatLngExpression => {
    const loc = this.initialLocation();
    return loc ? [loc.lat, loc.lng] : [-17.3895, -66.1568];
  });

  // ── Referencias al DOM ─────────────────────────────────────────────────────

  private readonly dialogRef = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  // ── Iconos ─────────────────────────────────────────────────────────────────

  protected readonly ChevronDown = ChevronDown;
  protected readonly ChevronUp = ChevronUp;
  protected readonly Info = Info;
  protected readonly MapPin = MapPin;
  protected readonly X = X;

  private toast = inject(ToastService);

  // ── Estado Leaflet (sin signal: referencias imperativas de la librería) ────

  private map: L.Map | null = null;
  private marker: L.Marker | null = null;

  // ── Callbacks del mapa ─────────────────────────────────────────────────────

  protected onMapReady(map: L.Map): void {
    this.map = map;

    const initial = this.initialLocation();
    if (initial) this.placeMarker(initial.lat, initial.lng, false);

    map.on('click', (e: L.LeafletMouseEvent) => {
      this.placeMarker(e.latlng.lat, e.latlng.lng, true);
    });
  }

  // ── Acciones ───────────────────────────────────────────────────────────────
  constructor() {
    effect(() => {
      const initial = this.initialLocation();
      if (initial && !this.selectedLocation()) {
        this.selectedLocation.set(initial);
      }
    });
  }
  openDialog(): void {
    this.dialogOpen.set(true);
    setTimeout(() => {
      this.dialogRef().nativeElement.showModal();
      // Solo captar GPS si no hay ubicación inicial (creación) ni seleccionada
      if (!this.initialLocation() && !this.selectedLocation()) {
        this.useMyLocation();
      }
    }, 0);
  }
  closeDialog(): void {
    this.dialogRef().nativeElement.close();
  }

  protected saveAndClose(): void {
    this.locationConfirmed.set(true);
    // toast
    this.toast.info('Ubicacion seleccionada', 'Se ha seleccionado la ubicacion correctamente');
    this.closeDialog();
  }

  protected clearLocation(): void {
    this.marker?.remove();
    this.marker = null;
    this.selectedLocation.set(null);
    this.locationConfirmed.set(false);
    this.locationCleared.emit();
  }

  protected useMyLocation(): void {
    if (!navigator.geolocation) {
      this.gpsError.set('Tu navegador no soporta geolocalización.');
      return;
    }

    this.gpsLoading.set(true);
    this.gpsError.set(null);

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        this.placeMarker(coords.latitude, coords.longitude, true);
        this.map?.flyTo([coords.latitude, coords.longitude], 17, { animate: true, duration: 1.2 });
        this.gpsLoading.set(false);
      },
      (error) => {
        const messages: Record<number, string> = {
          1: 'Permiso de ubicación denegado.',
          2: 'Ubicación no disponible.',
          3: 'Tiempo de espera agotado.',
        };
        this.gpsError.set(messages[error.code] ?? 'Error desconocido.');
        this.gpsLoading.set(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  flyTo(lat: number, lng: number, zoom = 16): void {
    this.map?.flyTo([lat, lng], zoom, { animate: true, duration: 1 });
  }

  // ── Helpers privados ───────────────────────────────────────────────────────

  private placeMarker(lat: number, lng: number, emitEvent: boolean): void {
    const location: LatLng = { lat, lng };

    if (this.marker) {
      this.marker.setLatLng([lat, lng]);
    } else {
      this.marker = L.marker([lat, lng], { draggable: true }).addTo(this.map!);
      this.marker.on('dragend', (e: L.DragEndEvent) => {
        const pos = (e.target as L.Marker).getLatLng();
        const dragged: LatLng = { lat: pos.lat, lng: pos.lng };
        this.selectedLocation.set(dragged);
        this.locationSelected.emit(dragged);
      });
    }

    this.selectedLocation.set(location);
    if (emitEvent) this.locationSelected.emit(location);
  }
}
