import { Component, input, output, signal } from '@angular/core';
import { ArrowLeft, Clock, Download, FileText, LucideAngularModule, MapPin, Store, Timer } from "lucide-angular";
import { RtButton } from "../../../../../shared/components/rt-button/rt-button";
export interface VisitDetail {
  id: string;
  statusLabel: string;
  clientName: string;
  clientAddress: string;
  arrivalTime: string;
  durationMinutes: number;
  notes: string;
  clientCoords: { lat: number; lng: number };
  collaboratorCoords: { lat: number; lng: number };
}
@Component({
  selector: 'app-detail-visit',
  imports: [LucideAngularModule, RtButton],
  templateUrl: './detail-visit.html',
})
export default class DetailVisit { 

protected readonly ArrowLeft = ArrowLeft;
  protected readonly MapPin = MapPin;
  protected readonly Store = Store;
  protected readonly Clock = Clock;
  protected readonly Timer = Timer;
  protected readonly FileText = FileText;
  protected readonly Download = Download;

  // Input — datos de la visita
  visit = signal<VisitDetail>({
    id: 'VST-89240',
    statusLabel: 'Completada',
    clientName: 'Distribuidora Central',
    clientAddress: 'Av. Insurgentes Sur 1234, CDMX',
    arrivalTime: '10:45 AM',
    durationMinutes: 25,
    notes: 'Se entregaron 15 cajas del pedido #8821. El gerente de tienda no se encontraba presente, por lo que la recepción fue firmada por el supervisor de turno. No se reportaron incidencias con el empaque.',
    clientCoords: { lat: 19.4326, lng: -99.1332 },
    collaboratorCoords: { lat: 19.4331, lng: -99.1340 },
  });
   onBack(): void {
    console.log('Volver');
  }

  onDownloadReport(): void {
    console.log('Descargar reporte:', this.visit().id);
  }
}
