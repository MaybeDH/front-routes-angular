import { Component, inject } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { LucideAngularModule, Caravan, ArrowLeft } from 'lucide-angular';

interface PrivacySection {
  readonly id: string;
  readonly label: string;
}

@Component({
  selector: 'app-privacy-policy',
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './privacy-policy.html',
})
export default class PrivacyPolicy {
  protected router = inject(Router);
  readonly Caravan = Caravan;
  readonly ArrowLeft = ArrowLeft;
  readonly lastUpdated = '2 de julio de 2026';
  readonly sections: readonly PrivacySection[] = [
    { id: 'introduccion', label: 'Introducción y alcance' },
    { id: 'responsable', label: 'Responsable del tratamiento' },
    { id: 'datos', label: 'Datos que recopilamos' },
    { id: 'finalidad', label: 'Finalidad del tratamiento' },
    { id: 'base-juridica', label: 'Base jurídica' },
    { id: 'destinatarios', label: 'Destinatarios y encargados' },
    { id: 'transferencias', label: 'Transferencias internacionales' },
    { id: 'retencion', label: 'Conservación de los datos' },
    { id: 'seguridad', label: 'Seguridad' },
    { id: 'derechos', label: 'Derechos del titular' },
    { id: 'sensibles', label: 'Datos sensibles' },
    { id: 'menores', label: 'Menores de edad' },
    { id: 'cookies', label: 'Cookies y almacenamiento local' },
    { id: 'cambios', label: 'Cambios de la política' },
    { id: 'contacto', label: 'Contacto y reclamaciones' },
  ];
}
