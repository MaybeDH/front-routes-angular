import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { OfflineDisabled } from './offline-disabled.directive';
import { ConnectivityService } from './connectivity.service';
import { ToastService } from '../services/toast.service';

class FakeConnectivity {
  readonly isOnline = signal(true);
}

class FakeToast {
  readonly shown: string[] = [];
  info(title: string): string {
    this.shown.push(title);
    return title;
  }
}

/**
 * Los dos casos que importan son distintos y hay que probarlos por separado:
 *
 * 1. `(click)` en el MISMO elemento que la directiva. Aca el bloqueo depende de
 *    en que orden Angular registra el listener del template y el host listener
 *    de la directiva, porque stopImmediatePropagation solo frena lo que se
 *    registro DESPUES en ese mismo elemento.
 * 2. `(click)` en un ANCESTRO (el patron rt-button: la directiva va en el
 *    componente y el <button> real esta adentro). Ahi alcanza con frenar la
 *    propagacion hacia arriba.
 */
@Component({
  standalone: true,
  imports: [OfflineDisabled],
  template: `
    <button id="same" type="button" (click)="sameEl()" offlineDisabled>guardar</button>

    <div id="wrapper" (click)="ancestor()">
      <span offlineDisabled><button id="inner" type="button">guardar</button></span>
    </div>

    <form (submit)="submitted()">
      <button id="submit" type="submit" offlineDisabled>enviar</button>
    </form>
  `,
})
class HostComponent {
  sameElCalls = 0;
  ancestorCalls = 0;
  submitCalls = 0;

  sameEl(): void {
    this.sameElCalls++;
  }
  ancestor(): void {
    this.ancestorCalls++;
  }
  submitted(): void {
    this.submitCalls++;
  }
}

describe('OfflineDisabled', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let connectivity: FakeConnectivity;
  let toast: FakeToast;

  function click(id: string): void {
    fixture.debugElement
      .query(By.css(`#${id}`))
      .nativeElement.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  }

  beforeEach(() => {
    connectivity = new FakeConnectivity();
    toast = new FakeToast();
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        { provide: ConnectivityService, useValue: connectivity },
        { provide: ToastService, useValue: toast },
      ],
    });
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('con conexion deja pasar el click y no avisa nada', () => {
    click('same');

    expect(host.sameElCalls).toBe(1);
    expect(toast.shown).toEqual([]);
  });

  // EL CASO CRITICO. Si esto falla, el bloqueo es decorativo en
  // edit-password.html:171 y search-route-template.html:139, que son
  // exactamente los dos call sites con (click) en el mismo elemento.
  it('sin conexion NO ejecuta el handler declarado en el mismo elemento', () => {
    connectivity.isOnline.set(false);
    fixture.detectChanges();

    click('same');

    expect(host.sameElCalls).toBe(0);
    expect(toast.shown).toEqual(['Necesita conexión']);
  });

  it('sin conexion frena tambien el handler de un ancestro', () => {
    connectivity.isOnline.set(false);
    fixture.detectChanges();

    click('inner');

    expect(host.ancestorCalls).toBe(0);
  });

  // El patron de route.html:94 y waypoint.html:166: submit dentro de un form.
  it('sin conexion cancela el submit del formulario', () => {
    connectivity.isOnline.set(false);
    fixture.detectChanges();

    click('submit');

    expect(host.submitCalls).toBe(0);
  });

  it('marca el elemento como deshabilitado para accesibilidad', () => {
    connectivity.isOnline.set(false);
    fixture.detectChanges();

    const el = fixture.debugElement.query(By.css('#same')).nativeElement as HTMLElement;
    expect(el.getAttribute('aria-disabled')).toBe('true');
    expect(el.classList.contains('is-offline-blocked')).toBe(true);
  });

  it('al volver la conexion se destraba', () => {
    connectivity.isOnline.set(false);
    fixture.detectChanges();
    click('same');
    expect(host.sameElCalls).toBe(0);

    connectivity.isOnline.set(true);
    fixture.detectChanges();
    click('same');

    expect(host.sameElCalls).toBe(1);
  });
});
