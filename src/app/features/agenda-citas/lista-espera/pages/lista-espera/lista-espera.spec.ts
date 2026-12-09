import { Component, input, output, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { ListaEspera } from './lista-espera';
import { Sidebar } from '../../../../../core/layouts/sidebar/sidebar';
import { MenuService } from '../../../../../core/services/menu.service';
import { AuthService } from '../../../../autenticacion-seguridad/Auth/services/auth.service';
import { ListaEsperaAcceso } from '../../services/lista-espera-acceso.service';
import { ahora, indicadores, oferta, pagina, solicitud } from '../../lista-espera.testing';
import { MenuModulo } from '../../../../../core/models/menu.models';

@Component({ selector: 'app-sidebar', template: '' })
class SidebarPrueba {
  mobileOpen = input(false);
  mostrarEmpresaMovil = input(true);
  mobileClose = output<void>();
}

describe('ListaEspera: página, seguridad y ciclo de vida', () => {
  let fixture: ComponentFixture<ListaEspera>, page: ListaEspera, http: HttpTestingController;
  const revision = signal(0),
    tenant = signal<string | null>('clinica-a');
  const modulos = signal<MenuModulo[]>([]);
  const estado = signal<'listo' | 'cargando' | 'error'>('listo');
  const auth = {
    revisionSesion: revision,
    tenantCode: tenant,
    sincronizarSesion: vi.fn(),
    esSesionActual: (r: number) => r === revision() && !!tenant(),
    logout: vi.fn(() => {
      tenant.set(null);
      revision.update((r) => r + 1);
    }),
  };
  function permiso(accion: string) {
    modulos.set([
      {
        id: 2,
        nombre: 'Agenda y Citas',
        funciones: [
          { id: 44, nombre: 'Gestionar lista de espera', accion_id: 3, accion_nombre: accion },
        ],
      },
    ]);
  }
  function req(suffix: string): TestRequest {
    return http.expectOne((r) => r.url.endsWith(suffix));
  }
  function responder(items = [solicitud], total = items.length, num = 1): void {
    req('/solicitudes').flush(pagina(items, total, num));
    req('/indicadores').flush(indicadores);
    fixture.detectChanges();
  }
  function iniciar(): void {
    fixture = TestBed.createComponent(ListaEspera);
    page = fixture.componentInstance;
    fixture.detectChanges();
    req('/oftalmologos').flush([
      { id: 3, nombres: 'Ana', apellidos: 'Pérez', matricula: 'T-3', especialidad: null },
    ]);
  }
  beforeEach(() => {
    vi.useFakeTimers();
    revision.set(0);
    tenant.set('clinica-a');
    estado.set('listo');
    permiso('AMBAS');
    auth.logout.mockClear();
    TestBed.configureTestingModule({
      imports: [ListaEspera],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        {
          provide: MenuService,
          useValue: {
            modulos,
            estado,
            cargar: vi.fn(),
            reintentar: vi.fn(),
            cargando: () => estado() === 'cargando',
            error: () => estado() === 'error',
          },
        },
      ],
    }).overrideComponent(ListaEspera, {
      remove: { imports: [Sidebar] },
      add: { imports: [SidebarPrueba] },
    });
    http = TestBed.inject(HttpTestingController);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });
  afterEach(() => {
    fixture?.destroy();
    http.verify({ ignoreCancelled: true });
    vi.useRealTimers();
  });

  it('presenta carga, seis indicadores reales y solicitudes con detalle', () => {
    iniciar();
    expect(fixture.nativeElement.textContent).toContain('Consultando información');
    responder();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('.indicador strong').length).toBe(6);
    expect([...el.querySelectorAll('.indicador strong')].map((e) => e.textContent?.trim())).toEqual(
      ['7', '2', '4', '1', '3', '6'],
    );
    expect(el.textContent).toContain('Paciente #8');
    expect(el.textContent).toContain('Ana Pérez');
    expect(el.textContent).toContain('10/12/2026');
    page.abrir(solicitud);
    fixture.detectChanges();
    expect(el.querySelector('dialog')?.textContent).toContain('Control');
  });
  it('filtra en servidor y convierte fecha a período de indicadores', () => {
    iniciar();
    responder();
    page.filtros.patchValue({ estado: 'ACTIVA', fecha: '2026-12-10', oftalmologo_id: '3' });
    page.aplicar();
    const lista = req('/solicitudes');
    expect(lista.request.params.get('estado')).toBe('ACTIVA');
    expect(lista.request.params.get('oftalmologo_id')).toBe('3');
    lista.flush(pagina([]));
    const metricas = req('/indicadores');
    expect(metricas.request.params.get('estado')).toBeNull();
    expect(metricas.request.params.get('fecha_desde')).toBe('2026-12-10');
    expect(metricas.request.params.get('fecha_hasta')).toBe('2026-12-10');
    metricas.flush(indicadores);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Sin resultados');
  });
  it('pagina en servidor y cambia tamaño regresando a la primera página', () => {
    iniciar();
    responder([solicitud], 21);
    page.cambiarPagina(2);
    const second = req('/solicitudes');
    expect(second.request.params.get('page')).toBe('2');
    second.flush(pagina([solicitud], 21, 2));
    req('/indicadores').flush(indicadores);
    page.cambiarTamano('10');
    const resized = req('/solicitudes');
    expect(resized.request.params.get('page')).toBe('1');
    expect(resized.request.params.get('page_size')).toBe('10');
    resized.flush(pagina([]));
    req('/indicadores').flush(indicadores);
  });
  it('cambia ofertas y reasignaciones usando sus endpoints y filtros', () => {
    iniciar();
    responder();
    page.cambiarVista('ofertas');
    req('/ofertas').flush(pagina([oferta]));
    req('/indicadores').flush(indicadores);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('5:00');
    expect(fixture.nativeElement.textContent).not.toContain('Aceptar oferta');
    page.cambiarVista('reasignaciones');
    req('/reasignaciones').flush(
      pagina([{ ...oferta, estado: 'ACEPTADA', cita_generada_id: 30, fecha_respuesta: ahora }]),
    );
    req('/indicadores').flush(indicadores);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('#30');
    page.filtros.patchValue({ fecha_desde: '2026-12-11', fecha_hasta: '2026-12-01' });
    page.aplicar();
    expect(page.error()).toContain('orden de las fechas');
    http.expectNone((r) => r.url.endsWith('/reasignaciones'));
  });
  it('no duplica cancelación y refresca tabla e indicadores después del PATCH', () => {
    iniciar();
    responder();
    page.abrir(solicitud, true);
    fixture.detectChanges();
    page.confirmarCancelacion();
    page.confirmarCancelacion();
    expect(page.guardando()).toBe(true);
    const patch = req('/solicitudes/12/cancelar');
    expect(patch.request.method).toBe('PATCH');
    patch.flush({ solicitud: { ...solicitud, estado: 'CANCELADA' }, servidor_ahora: ahora });
    responder([{ ...solicitud, estado: 'CANCELADA' }]);
    expect(page.guardando()).toBe(false);
    expect(page.detalle()).toBeNull();
    expect(page.aviso()).toContain('correctamente');
  });
  it('409 cierra confirmación, informa y consulta el estado sin repetir PATCH', () => {
    iniciar();
    responder();
    page.abrir(solicitud, true);
    page.confirmarCancelacion();
    req('/solicitudes/12/cancelar').flush({}, { status: 409, statusText: 'Conflict' });
    expect(page.aviso()).toContain('cambió de estado');
    expect(page.detalle()).toBeNull();
    responder();
    http.expectNone((r) => r.method === 'PATCH');
  });
  it('lectura permite consultar y bloquea cancelación incluso invocándola directamente', () => {
    permiso('LECTURA');
    iniciar();
    responder();
    expect(TestBed.inject(ListaEsperaAcceso).escritura()).toBe(false);
    expect(fixture.nativeElement.querySelector('[aria-label="Cancelar solicitud 12"]')).toBeNull();
    page.abrir(solicitud, true);
    expect(page.detalle()).toBeNull();
    page.confirmarCancelacion();
    http.expectNone((r) => r.method === 'PATCH');
  });
  it('no realiza consultas administrativas sin lectura', () => {
    permiso('ESCRITURA');
    fixture = TestBed.createComponent(ListaEspera);
    page = fixture.componentInstance;
    fixture.detectChanges();
    http.expectNone((r) => r.url.includes('/lista-espera/'));
    expect(fixture.nativeElement.textContent).toContain('Acceso denegado');
  });
  it('403 borra todos los datos y bloquea polling hasta volver a verificar permisos', () => {
    iniciar();
    responder();
    page.actualizar();
    req('/solicitudes').flush({}, { status: 403, statusText: 'Forbidden' });
    req('/indicadores').flush(indicadores);
    fixture.detectChanges();
    expect(page.resultado()).toBeNull();
    expect(page.indicadores()).toBeNull();
    expect(page.oftalmologos()).toEqual([]);
    expect(page.denegado()).toBe(true);
    vi.advanceTimersByTime(31000);
    http.expectNone((r) => r.url.includes('/lista-espera/'));
  });
  it('prioriza 401 de indicadores aunque la tabla falle con otro código', () => {
    iniciar();
    req('/solicitudes').flush({}, { status: 503, statusText: 'Unavailable' });
    req('/indicadores').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.logout).toHaveBeenCalledOnce();
    expect(page.resultado()).toBeNull();
    expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/login']);
  });
  it('muestra errores de conexión y permite reintentar', () => {
    iniciar();
    req('/solicitudes').error(new ProgressEvent('error'));
    req('/indicadores').flush(indicadores);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No se pudo conectar');
    page.actualizar();
    responder();
    expect(page.error()).toBeNull();
  });
  it('cancela consultas antiguas al cambiar filtros y descarta sus resultados', () => {
    iniciar();
    const antigua = req('/solicitudes'),
      metrics = req('/indicadores');
    page.filtros.patchValue({ estado: 'CANCELADA' });
    page.aplicar();
    expect(antigua.cancelled).toBe(true);
    expect(metrics.cancelled).toBe(true);
    responder([]);
    expect(page.resultado()?.items).toEqual([]);
  });
  it('limpia datos y cancela solicitudes al cambiar clínica, sin reutilizar resultados previos', () => {
    iniciar();
    responder();
    page.actualizar();
    const vieja = req('/solicitudes'),
      viejaMetricas = req('/indicadores');
    tenant.set('clinica-b');
    revision.update((r) => r + 1);
    modulos.set([]);
    fixture.detectChanges();
    expect(vieja.cancelled).toBe(true);
    expect(viejaMetricas.cancelled).toBe(true);
    expect(page.resultado()).toBeNull();
    expect(page.indicadores()).toBeNull();
    expect(page.detalle()).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Paciente #8');
  });
  it('no solapa polling y libera temporizador y HTTP al destruir', () => {
    iniciar();
    const pendiente = req('/solicitudes'),
      metrica = req('/indicadores');
    vi.advanceTimersByTime(31000);
    http.expectNone((r) => r.url.includes('/lista-espera/'));
    fixture.destroy();
    expect(pendiente.cancelled).toBe(true);
    expect(metrica.cancelled).toBe(true);
    vi.advanceTimersByTime(61000);
    http.expectNone((r) => r.url.includes('/lista-espera/'));
  });
  it('contador usa servidor, llega a cero y refresca sin mutar el estado de la oferta', () => {
    iniciar();
    responder();
    page.cambiarVista('ofertas');
    req('/ofertas').flush(pagina([{ ...oferta, fecha_expiracion: '2026-12-08T14:00:02Z' }]));
    req('/indicadores').flush(indicadores);
    expect(page.contador(page.ofertas()[0])).toBe('0:02');
    vi.advanceTimersByTime(3000);
    expect(page.restante(page.ofertas()[0])).toBe(0);
    expect(page.ofertas()[0].estado).toBe('PENDIENTE');
    req('/ofertas').flush(pagina([{ ...oferta, estado: 'EXPIRADA' }]));
    req('/indicadores').flush(indicadores);
    http.expectNone((r) => r.method === 'PATCH');
  });
});
