import { provideHttpClient } from '@angular/common/http';
import { HttpErrorResponse } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { SeguimientoTratamientosService } from './seguimiento-tratamientos.service';

describe('SeguimientoTratamientosService', () => {
  let service: SeguimientoTratamientosService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/seguimiento-tratamientos`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(SeguimientoTratamientosService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('consulta detalles de recetas elegibles con paginación y paciente autorizado', () => {
    service.elegibles(2, 25, 41).subscribe();
    const request = http.expectOne((item) => item.url === `${base}/elegibles`);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('pagina')).toBe('2');
    expect(request.request.params.get('tamano_pagina')).toBe('25');
    expect(request.request.params.get('paciente_id')).toBe('41');
    request.flush({ items: [], pagina: 2, tamano_pagina: 25, total: 0 });
  });

  it('activa un seguimiento con horario explícito, sin inferirlo de la receta', () => {
    const payload = {
      detalle_receta_id: 9,
      fecha_inicio: '2026-12-09',
      fecha_fin: '2027-01-07',
      horarios: [{ dia_semana: 1, hora_local: '08:30' }, { dia_semana: 3, hora_local: '20:00' }],
    };
    service.crear(payload).subscribe();
    const request = http.expectOne(base);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush({ id: 5 });
  });

  it('filtra la consulta de seguimientos sin alterar la respuesta del backend', () => {
    service.listar(1, 100, { pacienteId: 41, estado: 'ACTIVO' }).subscribe();
    const request = http.expectOne((item) => item.url === base);
    expect(request.request.params.get('paciente_id')).toBe('41');
    expect(request.request.params.get('estado')).toBe('ACTIVO');
    request.flush({ items: [], pagina: 1, tamano_pagina: 100, total: 0 });
  });

  it('consulta historial y adherencia con los parámetros documentados', () => {
    service.aplicaciones(5, '2026-12-01', '2026-12-09').subscribe();
    const aplicaciones = http.expectOne((item) => item.url === `${base}/5/aplicaciones`);
    expect(aplicaciones.request.params.get('fecha_desde')).toBe('2026-12-01');
    expect(aplicaciones.request.params.get('fecha_hasta')).toBe('2026-12-09');
    aplicaciones.flush({ items: [], fecha_desde: '2026-12-01', fecha_hasta: '2026-12-09', total: 0, pagina: 1, tamano_pagina: 100 });

    service.adherencia(5, '2026-12-01', '2026-12-09', 'SEMANA').subscribe();
    const adherencia = http.expectOne((item) => item.url === `${base}/5/adherencia`);
    expect(adherencia.request.params.get('agrupacion')).toBe('SEMANA');
    adherencia.flush({ seguimiento_id: 5, totales: { porcentaje: null }, serie: [] });
  });

  it('actualiza horarios futuros y el estado usando control de versión', () => {
    service.actualizarHorarios(5, { vigencia_desde: '2026-12-10', version: 3, horarios: [{ dia_semana: 2, hora_local: '09:15' }] }).subscribe();
    const horarios = http.expectOne(`${base}/5/horarios`);
    expect(horarios.request.method).toBe('PUT');
    expect(horarios.request.body.version).toBe(3);
    horarios.flush({ id: 5, version: 4 });

    service.actualizarEstado(5, 'SUSPENDIDO', 4).subscribe();
    const estado = http.expectOne(`${base}/5/estado`);
    expect(estado.request.method).toBe('PATCH');
    expect(estado.request.body).toEqual({ estado: 'SUSPENDIDO', version: 4 });
    estado.flush({ id: 5, version: 5 });
  });

  it('traduce errores de autenticación, autorización, recurso, concurrencia, validación y conexión', () => {
    const casos: Array<[number, string]> = [
      [0, 'conectar'], [401, 'sesión venció'], [403, 'permiso'], [404, 'no está disponible'],
      [409, 'cambiaron'], [422, 'fecha de inicio inválida'],
    ];
    for (const [status, mensaje] of casos) {
      const detalle = status === 422 ? 'Fecha de inicio inválida' : 'detalle privado';
      const error = new HttpErrorResponse({ status, error: { detail: detalle } });
      expect(service.mensajeError(error).toLowerCase()).toContain(mensaje.toLowerCase());
      if (status !== 422) expect(service.mensajeError(error)).not.toContain('detalle privado');
    }
  });
});
