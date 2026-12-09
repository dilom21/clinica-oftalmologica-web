import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, UrlTree, provideRouter } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { turnosPermissionGuard } from './turnos-permission.guard';

describe('turnosPermissionGuard', () => {
  let http: HttpTestingController;
  const route = (permission: string) => ({ data: { turnosPermission: permission, turnosAction: 'LECTURA' } }) as unknown as ActivatedRouteSnapshot;

  beforeEach(() => {
    localStorage.setItem('access_token', 'token-test');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.removeItem('access_token');
  });

  it('permite la ruta solo cuando el menú real contiene el permiso exacto', async () => {
    const result = TestBed.runInInjectionContext(() => turnosPermissionGuard(route('Consultar fila de atención'), {} as never));
    const allowed = firstValueFrom(result as Observable<boolean | UrlTree>);
    http.expectOne(`${environment.apiUrl}/seguridad/menu`).flush([{
      id: 1, nombre: 'Turnos Digitales',
      funciones: [{ id: 2, nombre: 'Consultar fila de atención', accion_id: 1, accion_nombre: 'LECTURA' }],
    }]);
    expect(await allowed).toBe(true);
  });

  it('deniega una ruta si el permiso no se encuentra en el menú', async () => {
    const result = TestBed.runInInjectionContext(() => turnosPermissionGuard(route('Consultar pantalla de sala de espera'), {} as never));
    const allowed = firstValueFrom(result as Observable<boolean | UrlTree>);
    http.expectOne(`${environment.apiUrl}/seguridad/menu`).flush([]);
    const decision = await allowed;
    expect(decision).toEqual(TestBed.inject(Router).parseUrl('/'));
  });
});
