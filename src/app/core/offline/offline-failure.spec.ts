import { HttpErrorResponse } from '@angular/common/http';
import { isOfflineFailure } from './offline-failure';

describe('isOfflineFailure', () => {
  it('trata status 0 como falta de conexion', () => {
    expect(isOfflineFailure(new HttpErrorResponse({ status: 0 }))).toBe(true);
  });

  // EL CASO QUE MOTIVA TODO: un 4xx es el servidor CONTESTANDO. Encolarlo le
  // anunciaba al usuario "guardado, se sincronizara" por un registro que ya
  // habia sido rechazado, y despues la cola archivaba ese mismo 4xx como error
  // terminal que nadie veia nunca.
  it.each([400, 401, 403, 404, 409, 422])('NO trata %i como falta de conexion', (status) => {
    expect(isOfflineFailure(new HttpErrorResponse({ status }))).toBe(false);
  });

  it('un 500 tampoco es falta de conexion: hubo servidor del otro lado', () => {
    expect(isOfflineFailure(new HttpErrorResponse({ status: 500 }))).toBe(false);
  });

  it('un error que no es HTTP no cuenta como offline', () => {
    expect(isOfflineFailure(new TypeError('boom'))).toBe(false);
  });
});
