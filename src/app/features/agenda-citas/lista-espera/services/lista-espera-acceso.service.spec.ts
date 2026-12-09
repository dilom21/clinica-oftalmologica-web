import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { firstValueFrom, Observable } from 'rxjs';
import { MenuModulo } from '../../../../core/models/menu.models';
import { MenuService } from '../../../../core/services/menu.service';
import { NavegacionService } from '../../../../core/services/navegacion.service';
import { AuthService } from '../../../autenticacion-seguridad/Auth/services/auth.service';
import { listaEsperaGuard } from '../../../../core/guards/lista-espera.guard';
import { authGuard } from '../../../../core/guards/auth.guard';
import { routes } from '../../../../app.routes';
import { accionListaEspera, ListaEsperaAcceso } from './lista-espera-acceso.service';

describe('Lista de espera: RBAC, navegación y acceso directo', () => {
  const revision = signal(0),
    tenant = signal<string | null>('clinica-a');
  const modulos = signal<MenuModulo[]>([]),
    estado = signal('listo');
  const modulo = (accion_nombre: string, nombre = 'Agenda y Citas'): MenuModulo => ({
    id: 2,
    nombre,
    funciones: [{ id: 44, nombre: 'Gestionar lista de espera', accion_id: 3, accion_nombre }],
  });
  beforeEach(() => {
    revision.set(0);
    tenant.set('clinica-a');
    modulos.set([modulo('AMBAS')]);
    estado.set('listo');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: MenuService, useValue: { modulos, estado, cargar: vi.fn() } },
        {
          provide: AuthService,
          useValue: {
            revisionSesion: revision,
            tenantCode: tenant,
            sincronizarSesion: vi.fn(),
            esSesionActual: (r: number) => r === revision() && !!tenant(),
          },
        },
      ],
    });
  });
  it.each([
    ['LECTURA', true, false],
    ['AMBAS', true, true],
    ['ESCRITURA', false, false],
    ['', false, false],
    ['ADMIN', false, false],
  ])('permiso %s: lectura=%s escritura=%s', (accion, lee, escribe) => {
    modulos.set([modulo(accion)]);
    const acceso = TestBed.inject(ListaEsperaAcceso);
    expect(acceso.lectura()).toBe(lee);
    expect(acceso.escritura()).toBe(escribe);
  });
  it('rechaza módulos incorrectos, duplicados y sesión sin tenant', () => {
    expect(accionListaEspera([modulo('AMBAS', 'Otro')])).toBeNull();
    expect(accionListaEspera([modulo('LECTURA'), modulo('AMBAS')])).toBeNull();
    const acceso = TestBed.inject(ListaEsperaAcceso);
    tenant.set(null);
    expect(acceso.lectura()).toBe(false);
    tenant.set('clinica-b');
    revision.update((r) => r + 1);
    modulos.set([]);
    expect(acceso.lectura()).toBe(false);
  });
  it('registra una sola ruta protegida por autenticación y RBAC', () => {
    const matches = routes.filter((r) => r.path === 'lista-espera');
    expect(matches).toHaveLength(1);
    expect(matches[0].canActivate).toEqual([authGuard, listaEsperaGuard]);
    expect(routes.indexOf(matches[0])).toBeLessThan(routes.findIndex((r) => r.path === '**'));
    expect(typeof matches[0].loadComponent).toBe('function');
  });
  it('menú utiliza nombre exacto, módulo y lectura sin enlaces duplicados', () => {
    const nav = new NavegacionService();
    expect(nav.rutaDeFuncion('Gestionar lista de espera')).toBe('/lista-espera');
    expect(nav.rutaDeFuncion('Gestionar lista de espera (Web)')).toBeNull();
    for (const accion of ['LECTURA', 'AMBAS'])
      expect(nav.puedeMostrarFuncion(modulo(accion), modulo(accion).funciones[0])).toBe(true);
    for (const accion of ['ESCRITURA', ''])
      expect(nav.puedeMostrarFuncion(modulo(accion), modulo(accion).funciones[0])).toBe(false);
    expect(nav.puedeMostrarFuncion(modulo('AMBAS', 'Otro'), modulo('AMBAS').funciones[0])).toBe(
      false,
    );
  });
  async function accesoDirecto(): Promise<boolean | UrlTree> {
    const result = TestBed.runInInjectionContext(() =>
      listaEsperaGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
    if (result instanceof Observable) {
      const p = firstValueFrom(result);
      TestBed.tick();
      return (await p) as boolean | UrlTree;
    }
    return (await result) as boolean | UrlTree;
  }
  it('permite acceso directo autorizado', async () => expect(await accesoDirecto()).toBe(true));
  it('deniega acceso directo sin lectura', async () => {
    modulos.set([modulo('ESCRITURA')]);
    expect(TestBed.inject(Router).serializeUrl((await accesoDirecto()) as UrlTree)).toContain(
      'lista-espera-denegado',
    );
  });
  it('redirige a login sin tenant válido', async () => {
    tenant.set(null);
    expect(TestBed.inject(Router).serializeUrl((await accesoDirecto()) as UrlTree)).toBe('/login');
  });
  it('no autoriza si cambia la sesión mientras se carga el menú', async () => {
    estado.set('cargando');
    const pendiente = accesoDirecto();
    revision.update((r) => r + 1);
    estado.set('listo');
    TestBed.tick();
    expect(TestBed.inject(Router).serializeUrl((await pendiente) as UrlTree)).toContain('denegado');
  });
  it('no autoriza si falla la comprobación del menú', async () => {
    estado.set('error');
    expect(TestBed.inject(Router).serializeUrl((await accesoDirecto()) as UrlTree)).toContain(
      'denegado',
    );
  });
});
