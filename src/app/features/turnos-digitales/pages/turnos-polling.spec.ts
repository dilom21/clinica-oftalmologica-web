import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { GestionTurnos } from './gestion-turnos/gestion-turnos';
import { PantallaEspera } from './pantalla-espera/pantalla-espera';

describe('actualización periódica de turnos digitales', () => {
  const api = environment.apiUrl;

  it('actualiza la fila cada 15 segundos sin solapar una consulta anterior', async () => {
    vi.useFakeTimers();
    let fixture: ComponentFixture<GestionTurnos> | undefined;
    let http: HttpTestingController | undefined;
    try {
      await TestBed.configureTestingModule({
        imports: [GestionTurnos],
        providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      }).compileComponents();
      fixture = TestBed.createComponent(GestionTurnos);
      http = TestBed.inject(HttpTestingController);
      fixture.detectChanges();
      http.expectOne(`${api}/seguridad/menu`).flush([{ id: 1, nombre: 'Turnos Digitales', funciones: [
        { id: 1, nombre: 'Consultar fila de atención', accion_id: 1, accion_nombre: 'LECTURA' },
      ] }]);
      http.expectOne(`${api}/agenda-citas/oftalmologos`).flush([
        { id: 3, matricula: 'MP-3', nombres: 'Elena', apellidos: 'Paz', especialidad: null },
      ]);
      await vi.advanceTimersByTimeAsync(0);

      const selector = fixture.nativeElement.querySelector('.turnos-filters select') as HTMLSelectElement;
      selector.value = '3';
      selector.dispatchEvent(new Event('change'));
      const primeraConsulta = http.expectOne((request) => request.url === `${api}/turnos/fila`);
      primeraConsulta.flush([]);

      await vi.advanceTimersByTimeAsync(14_999);
      http.expectNone((request) => request.url === `${api}/turnos/fila`);
      await vi.advanceTimersByTimeAsync(1);
      const consultaPeriodica = http.expectOne((request) => request.url === `${api}/turnos/fila`);
      consultaPeriodica.flush([]);
    } finally {
      fixture?.destroy();
      http?.verify();
      vi.useRealTimers();
    }
  });

  it('actualiza la pantalla cada 10 segundos después de la consulta inicial', async () => {
    vi.useFakeTimers();
    let fixture: ComponentFixture<PantallaEspera> | undefined;
    let http: HttpTestingController | undefined;
    try {
      await TestBed.configureTestingModule({
        imports: [PantallaEspera],
        providers: [
          provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
          { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ fecha: '2026-12-08', oftalmologo_id: '3' }) } } },
        ],
      }).compileComponents();
      fixture = TestBed.createComponent(PantallaEspera);
      http = TestBed.inject(HttpTestingController);
      fixture.detectChanges();
      http.expectOne((request) => request.url === `${api}/turnos/pantalla`).flush([]);

      await vi.advanceTimersByTimeAsync(9_999);
      http.expectNone((request) => request.url === `${api}/turnos/pantalla`);
      await vi.advanceTimersByTimeAsync(1);
      http.expectOne((request) => request.url === `${api}/turnos/pantalla`).flush([]);
    } finally {
      fixture?.destroy();
      http?.verify();
      vi.useRealTimers();
    }
  });
});
