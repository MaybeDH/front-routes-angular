import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { LucideAngularModule, Caravan, ArrowLeft } from 'lucide-angular';

interface TermsSection {
  readonly id: string;
  readonly label: string;
}

@Component({
  selector: 'app-terms',
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './terms.html',
})
export default class Terms {
  protected router = inject(Router);
  readonly Caravan = Caravan;
  readonly ArrowLeft = ArrowLeft;
  readonly lastUpdated = '2 de julio de 2026';
  readonly sections: readonly TermsSection[] = [
    { id: 'aceptacion', label: 'Aceptación de los términos' },
    { id: 'definiciones', label: 'Definiciones' },
    { id: 'cuenta', label: 'Cuenta y registro' },
    { id: 'tenants', label: 'Organizaciones y responsabilidades' },
    { id: 'uso-aceptable', label: 'Uso aceptable' },
    { id: 'servicio', label: 'Funcionalidades del servicio' },
    { id: 'terceros', label: 'Servicios de terceros' },
    { id: 'propiedad', label: 'Propiedad intelectual' },
    { id: 'datos', label: 'Datos personales' },
    { id: 'facturacion', label: 'Tasas y facturación' },
    { id: 'garantias', label: 'Exención de garantías' },
    { id: 'responsabilidad', label: 'Limitación de responsabilidad' },
    { id: 'vigencia', label: 'Vigencia y terminación' },
    { id: 'modificaciones', label: 'Modificaciones de los términos' },
    { id: 'legislacion', label: 'Legislación aplicable y jurisdicción' },
    { id: 'contacto', label: 'Contacto' },
  ];
}
