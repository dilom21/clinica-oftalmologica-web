import { provideHttpClient } from '@angular/common/http';
import { HttpErrorResponse } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { TurnosDigitalesService } from './turnos-digitales.service';

describe('TurnosDigitalesService', () => {
  let service: TurnosDigitalesService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/turnos`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(TurnosDigitalesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('envía el payload QR sin transformarlo y recibe la respuesta real de check-in', () => {
    const qrPayload = 'tqr:v1:token-seguro-de-prueba-con-longitud-suficiente';
    const respuesta = {
      id: 17, cita_id: 8, oftalmologo_id: 3, numero: 12, estado: 'EN_ESPERA',
      fecha: '2026-12-08', llegada_at: '2026-12-08T12:00:00Z', pacientes_delante: 2,
      paciente_nombre: 'Paciente de prueba',
    } as const;

    service.registrarLlegada({ qr_payload: qrPayload }).subscribe((result) => expect(result).toEqual(respuesta));
    const request = http.expectOne(`${base}/check-in`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ qr_payload: qrPayload });
    request.flush(respuesta);
  });

  it('consulta fila con fecha y oftalmólogo requeridos', () => {
    service.consultarFila({ fecha: '2026-12-08', oftalmologo_id: 3 }).subscribe();
    const request = http.expectOne((item) => item.url === `${base}/fila`);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('fecha')).toBe('2026-12-08');
    expect(request.request.params.get('oftalmologo_id')).toBe('3');
    request.flush([]);
  });

  it('delega la selección del siguiente turno al backend', () => {
    service.llamarSiguiente({ fecha: '2026-12-08', oftalmologo_id: 3 }).subscribe();
    const request = http.expectOne(`${base}/llamar-siguiente`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ fecha: '2026-12-08', oftalmologo_id: 3 });
    request.flush({ turno: null });
  });

  it('usa las rutas reales para iniciar y cancelar un turno', () => {
    service.iniciarAtencion(17).subscribe();
    const iniciar = http.expectOne(`${base}/17/iniciar`);
    expect(iniciar.request.method).toBe('POST');
    expect(iniciar.request.body).toBeNull();
    iniciar.flush({});

    service.cancelarTurno(17).subscribe();
    const cancelar = http.expectOne(`${base}/17/cancelar`);
    expect(cancelar.request.method).toBe('POST');
    expect(cancelar.request.body).toBeNull();
    cancelar.flush({});
  });

  it('la pantalla consume solo el endpoint protegido /pantalla', () => {
    service.consultarPantalla({ fecha: '2026-12-08', oftalmologo_id: 3 }).subscribe();
    const request = http.expectOne((item) => item.url === `${base}/pantalla`);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('fecha')).toBe('2026-12-08');
    expect(request.request.params.get('oftalmologo_id')).toBe('3');
    request.flush([]);
    http.expectNone(`${base}/fila`);
  });

  it('traduce los errores HTTP y de conexión sin revelar el cuerpo del error', () => {
    const mensajes: Record<number, string> = {
      0: 'No se pudo conectar', 401: 'La sesión venció', 403: 'no tiene permiso',
      404: 'no es válido', 409: 'estado del turno cambió', 410: 'expiró', 422: 'formato inválido',
    };
    for (const [status, fragmento] of Object.entries(mensajes)) {
      const error = new HttpErrorResponse({ status: Number(status), error: { detail: 'no mostrar este contenido' } });
      expect(service.mensajeError(error, 'check-in')).toContain(fragmento);
      expect(service.mensajeError(error, 'check-in')).not.toContain('no mostrar este contenido');
    }
  });
});
