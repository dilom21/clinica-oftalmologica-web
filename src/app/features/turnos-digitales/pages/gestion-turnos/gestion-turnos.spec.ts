import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { GestionTurnos } from './gestion-turnos';

describe('GestionTurnos', () => {
  let fixture: ComponentFixture<GestionTurnos>;
  let http: HttpTestingController;
  const api = environment.apiUrl;
  const permisos = [{
    id: 91, nombre: 'Turnos Digitales', funciones: [
      { id: 1, nombre: 'Consultar fila de atención', accion_id: 1, accion_nombre: 'LECTURA' },
      { id: 2, nombre: 'Registrar llegada de turno', accion_id: 2, accion_nombre: 'ESCRITURA' },
      { id: 3, nombre: 'Llamar siguiente turno', accion_id: 2, accion_nombre: 'ESCRITURA' },
      { id: 4, nombre: 'Cancelar turno digital', accion_id: 2, accion_nombre: 'ESCRITURA' },
      { id: 5, nombre: 'Iniciar atención de turno', accion_id: 2, accion_nombre: 'ESCRITURA' },
    ],
  }, {
    id: 92, nombre: 'Pacientes e Historial Clínico', funciones: [
      { id: 6, nombre: 'Registrar consulta clínica', accion_id: 2, accion_nombre: 'ESCRITURA' },
    ],
  }];

  beforeEach(async () => {
    localStorage.setItem('access_token', `header.${btoa(JSON.stringify({ sub: '3', rol_id: 2 }))}.signature`);
    await TestBed.configureTestingModule({
      imports: [GestionTurnos],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(GestionTurnos);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne(`${api}/seguridad/menu`).flush(permisos);
    http.expectOne(`${api}/agenda-citas/oftalmologos`).flush([
      { id: 3, matricula: 'MP-3', nombres: 'Elena', apellidos: 'Paz', especialidad: 'Retina' },
    ]);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    fixture.destroy();
    localStorage.removeItem('access_token');
  });

  function seleccionarOftalmologo(): void {
    const select = fixture.nativeElement.querySelector('.turnos-filters select') as HTMLSelectElement;
    select.value = '3';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('calcula los estados presentes y señala que el total atendido no existe en el contrato de fila', () => {
    seleccionarOftalmologo();
    const request = http.expectOne((item) => item.url === `${api}/turnos/fila`);
    expect(request.request.params.get('oftalmologo_id')).toBe('3');
    request.flush([
      { id: 1, cita_id: 11, numero: 1, estado: 'EN_ESPERA', fecha: '2026-12-08', hora_cita: '09:00', oftalmologo_id: 3, oftalmologo_nombre: 'Elena Paz', paciente_nombre: 'Paciente uno', llegada_at: '2026-12-08T12:00:00Z', llamado_at: null, inicio_at: null },
      { id: 2, cita_id: 12, numero: 2, estado: 'LLAMADO', fecha: '2026-12-08', hora_cita: '09:30', oftalmologo_id: 3, oftalmologo_nombre: 'Elena Paz', paciente_nombre: 'Paciente dos', llegada_at: '2026-12-08T12:05:00Z', llamado_at: '2026-12-08T12:06:00Z', inicio_at: null },
      { id: 3, cita_id: 13, numero: 3, estado: 'EN_ATENCION', fecha: '2026-12-08', hora_cita: '10:00', oftalmologo_id: 3, oftalmologo_nombre: 'Elena Paz', paciente_nombre: 'Paciente tres', llegada_at: '2026-12-08T12:10:00Z', llamado_at: '2026-12-08T12:11:00Z', inicio_at: '2026-12-08T12:12:00Z' },
    ]);
    fixture.detectChanges();
    const tarjetas = fixture.nativeElement.querySelectorAll('.turnos-summary__card strong') as NodeListOf<HTMLElement>;
    expect(Array.from(tarjetas).map((elemento) => elemento.textContent?.trim())).toEqual(['1', '1', '1', '—']);
    expect(fixture.nativeElement.textContent).toContain('no devuelve el histórico');
    expect(fixture.nativeElement.textContent).toContain('Paciente uno');
  });

  it('pide al backend llamar al siguiente turno y después refresca la fila', () => {
    seleccionarOftalmologo();
    const filaInicial = http.expectOne((item) => item.url === `${api}/turnos/fila`);
    filaInicial.flush([]);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.turnos-filters__actions .turnos-button--primary') as HTMLButtonElement).click();
    const llamada = http.expectOne(`${api}/turnos/llamar-siguiente`);
    expect(llamada.request.method).toBe('POST');
    expect(llamada.request.body).toEqual({ fecha: (fixture.componentInstance as any).fecha(), oftalmologo_id: 3 });
    llamada.flush({ turno: null });
    const recarga = http.expectOne((item) => item.url === `${api}/turnos/fila`);
    recarga.flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No hay turnos en espera para los filtros seleccionados');
  });

  it('conserva la última fila válida si una actualización falla', () => {
    seleccionarOftalmologo();
    http.expectOne((item) => item.url === `${api}/turnos/fila`).flush([
      { id: 1, cita_id: 11, numero: 7, estado: 'EN_ESPERA', fecha: '2026-12-08', hora_cita: '09:00', oftalmologo_id: 3, oftalmologo_nombre: 'Elena Paz', paciente_nombre: 'Paciente preservado', llegada_at: null, llamado_at: null, inicio_at: null },
    ]);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.turnos-filters__actions .turnos-button--secondary') as HTMLButtonElement).click();
    http.expectOne((item) => item.url === `${api}/turnos/fila`).error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Paciente preservado');
    expect(fixture.nativeElement.textContent).toContain('No se pudo conectar');
  });

  it('confirma la cancelación y delega la transición al endpoint real', () => {
    seleccionarOftalmologo();
    http.expectOne((item) => item.url === `${api}/turnos/fila`).flush([
      { id: 8, cita_id: 18, numero: 5, estado: 'EN_ESPERA', fecha: '2026-12-08', hora_cita: '09:00', oftalmologo_id: 3, oftalmologo_nombre: 'Elena Paz', paciente_nombre: 'Paciente a cancelar', llegada_at: null, llamado_at: null, inicio_at: null },
    ]);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.turnos-table .turnos-button--danger') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.turnos-confirm')).toBeTruthy();
    (fixture.nativeElement.querySelector('.turnos-confirm__actions .turnos-button--danger') as HTMLButtonElement).click();
    const request = http.expectOne(`${api}/turnos/8/cancelar`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeNull();
    request.flush({ id: 8, cita_id: 18, numero: 5, estado: 'CANCELADO', fecha: '2026-12-08', hora_cita: '09:00', oftalmologo_id: 3, oftalmologo_nombre: 'Elena Paz', paciente_nombre: 'Paciente a cancelar', llegada_at: null, llamado_at: null, inicio_at: null });
    http.expectOne((item) => item.url === `${api}/turnos/fila`).flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('fue cancelado');
  });

  it('inicia un turno llamado y abre CU15 con la cita recibida del backend', () => {
    seleccionarOftalmologo();
    http.expectOne((item) => item.url === `${api}/turnos/fila`).flush([
      { id: 9, cita_id: 19, numero: 6, estado: 'LLAMADO', fecha: '2026-12-08', hora_cita: '09:30', oftalmologo_id: 3, oftalmologo_nombre: 'Elena Paz', paciente_nombre: 'Paciente llamado', llegada_at: null, llamado_at: null, inicio_at: null },
    ]);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    (fixture.nativeElement.querySelector('.turnos-table .turnos-button--primary') as HTMLButtonElement).click();
    const request = http.expectOne(`${api}/turnos/9/iniciar`);
    expect(request.request.method).toBe('POST');
    request.flush({ id: 9, cita_id: 19, numero: 6, estado: 'EN_ATENCION', fecha: '2026-12-08', hora_cita: '09:30', oftalmologo_id: 3, oftalmologo_nombre: 'Elena Paz', paciente_nombre: 'Paciente llamado', llegada_at: null, llamado_at: null, inicio_at: '2026-12-08T12:00:00Z' });
    expect(navigate).toHaveBeenCalledWith(['/registrar-consulta-clinica'], {
      queryParams: { cita_id: 19, volver: 'turnos' },
    });
  });
});
