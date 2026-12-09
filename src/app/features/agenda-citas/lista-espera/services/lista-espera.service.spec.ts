import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../../environments/environment';
import { ListaEsperaService } from './lista-espera.service';
import {
  fechaAgenda,
  instanteLocal,
  interpretarError,
  segundosRestantes,
} from '../models/lista-espera.models';
import { ahora, indicadores, oferta, pagina, solicitud } from '../lista-espera.testing';

describe('ListaEsperaService: contrato HTTP administrativo', () => {
  let api: ListaEsperaService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/agenda-citas/lista-espera`;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ListaEsperaService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('envía filtros y paginación, conserva respuesta y delega JWT al interceptor', () => {
    const recibido = vi.fn();
    api
      .solicitudes({
        oftalmologo_id: 3,
        fecha: '2026-12-10',
        estado: 'ACTIVA',
        page: 2,
        page_size: 20,
      })
      .subscribe(recibido);
    const req = http.expectOne((r) => r.url === `${base}/solicitudes`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys().sort()).toEqual([
      'estado',
      'fecha',
      'oftalmologo_id',
      'page',
      'page_size',
    ]);
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('estado')).toBe('ACTIVA');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush(pagina([solicitud], 21, 2));
    expect(recibido).toHaveBeenCalledWith(pagina([solicitud], 21, 2));
  });
  it('omite filtros vacíos en ofertas', () => {
    api.ofertas({ fecha: '' }).subscribe();
    const req = http.expectOne(`${base}/ofertas`);
    expect(req.request.params.keys()).toEqual([]);
    req.flush(pagina([oferta]));
  });
  it('limita parámetros de reasignaciones a los soportados', () => {
    api
      .reasignaciones({
        estado: 'ACEPTADA',
        fecha: '2026-12-10',
        fecha_desde: '2026-12-01',
        fecha_hasta: '2026-12-31',
        page: 3,
      })
      .subscribe();
    const req = http.expectOne((r) => r.url === `${base}/reasignaciones`);
    expect(req.request.params.keys().sort()).toEqual(['fecha_desde', 'fecha_hasta', 'page']);
    req.flush(pagina([]));
  });
  it('no envía estado ni paginación a indicadores', () => {
    api
      .indicadores({
        estado: 'ACTIVA',
        page: 2,
        page_size: 10,
        oftalmologo_id: 3,
        fecha_desde: '2026-12-10',
      })
      .subscribe();
    const req = http.expectOne((r) => r.url === `${base}/indicadores`);
    expect(req.request.params.keys().sort()).toEqual(['fecha_desde', 'oftalmologo_id']);
    req.flush(indicadores);
  });
  it('cancela con PATCH sin aceptar o rechazar ofertas', () => {
    const recibido = vi.fn();
    api.cancelar(12).subscribe(recibido);
    const req = http.expectOne(`${base}/solicitudes/12/cancelar`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toBeNull();
    const { paciente_id, ...propia } = solicitud;
    const respuesta = { solicitud: { ...propia, estado: 'CANCELADA' }, servidor_ahora: ahora };
    req.flush(respuesta);
    expect(recibido).toHaveBeenCalledWith(respuesta);
  });
  it('propaga conflictos para que la página refresque sin repetir escritura', () => {
    const error = vi.fn();
    api.cancelar(12).subscribe({ error });
    http
      .expectOne(`${base}/solicitudes/12/cancelar`)
      .flush({}, { status: 409, statusText: 'Conflict' });
    expect(error.mock.calls[0][0].status).toBe(409);
  });
  it('reutiliza el catálogo existente de agenda', () => {
    api.oftalmologos().subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/oftalmologos'));
    expect(req.request.method).toBe('GET');
    req.flush([]);
  });
});

describe('Fechas y errores de lista de espera', () => {
  it('mantiene fecha local sin desplazarla por zona horaria', () =>
    expect(fechaAgenda('2026-12-10')).toBe('10/12/2026'));
  it('presenta instantes en Bolivia', () => expect(instanteLocal(ahora)).toContain('10:00'));
  it('usa el servidor, redondea y nunca presenta tiempos negativos', () => {
    expect(segundosRestantes(oferta.fecha_expiracion, Date.parse(ahora))).toBe(300);
    expect(
      segundosRestantes(oferta.fecha_expiracion, Date.parse(oferta.fecha_expiracion) - 1),
    ).toBe(1);
    expect(
      segundosRestantes(oferta.fecha_expiracion, Date.parse(oferta.fecha_expiracion) + 1000),
    ).toBe(0);
    expect(segundosRestantes('incorrecto', NaN)).toBe(0);
  });
  it.each([0, 401, 403, 404, 409, 422, 503, 500])(
    'muestra mensaje seguro para HTTP %i',
    (status) => {
      const error = interpretarError({ status, error: { detail: '<script>secreto</script>' } });
      expect(error.status).toBe(status);
      expect(error.mensaje.length).toBeGreaterThan(10);
      expect(error.mensaje).not.toContain('secreto');
    },
  );
});
