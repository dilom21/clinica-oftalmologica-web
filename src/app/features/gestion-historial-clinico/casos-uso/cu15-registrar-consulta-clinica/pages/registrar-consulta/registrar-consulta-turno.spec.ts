import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { environment } from '../../../../../../../environments/environment';
import { authInterceptor } from '../../../../../../core/interceptors/auth.interceptor';
import { VoiceRecognitionService } from '../../../../../../shared/services/voice-recognition.service';
import { RegistrarConsulta } from './registrar-consulta';

describe('CU15 desde un turno EN_ATENCION', () => {
  let fixture: ComponentFixture<RegistrarConsulta>;
  let http: HttpTestingController;
  const api = environment.apiUrl;
  const paciente = {
    id: 1, usuario_id: null, nombres: 'Paciente', apellidos: 'Turno', ci: '123',
    fecha_nacimiento: '1990-01-01', sexo: 'F', telefono: null, contacto_emergencia: null,
    fecha_registro: '2026-01-01', direccion: null, estado: true,
  };
  const cita = {
    id: 55, paciente_id: 1, oftalmologo_id: 3, fecha: '2026-12-08', hora_inicio: '09:00',
    hora_fin: '09:30', motivo: 'Consulta', observaciones: null, estado: 'EN_ESPERA',
    fecha_registro: null, fecha_actualizacion: null,
  };

  beforeEach(async () => {
    localStorage.setItem('access_token', 'token-turnos-test');
    const voz = {
      state: signal('idle'), mensajeError: signal(null),
      results$: new Subject().asObservable(), terminal$: new Subject().asObservable(),
      isSupported: () => false, start: () => 0, stop: () => undefined,
    };
    await TestBed.configureTestingModule({
      imports: [RegistrarConsulta],
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(), provideRouter([]),
        { provide: VoiceRecognitionService, useValue: voz },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ cita_id: '55', volver: 'turnos' }) } } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(RegistrarConsulta);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    fixture.destroy();
    localStorage.removeItem('access_token');
  });

  it('precarga la cita del turno, registra CU15 asociada y ofrece volver a la fila', () => {
    http.match((request) => request.url === `${api}/seguridad/menu`).forEach((request) => request.flush([]));
    http.expectOne(`${api}/pacientes`).flush([paciente]);
    http.expectOne(`${api}/agenda-citas/citas/55`).flush(cita);
    http.expectOne((request) => request.url === `${api}/historial-clinico/1`).flush({
      paciente,
      historial: { id: 10, fecha_apertura: '2026-01-02', observaciones_generales: null, antecedentes: [] },
    });
    http.expectOne((request) => request.url === `${api}/agenda-citas/citas` && request.params.get('paciente_id') === '1').flush([cita]);
    fixture.detectChanges();

    const component = fixture.componentInstance as unknown as {
      form: { controls: { anamnesis: { setValue: (value: string) => void } } };
      registrar: () => void;
    };
    component.form.controls.anamnesis.setValue('Hallazgos registrados en CU15.');
    fixture.detectChanges();
    component.registrar();

    const request = http.expectOne(`${api}/historial-clinico/consultas`);
    expect(request.request.body.cita_id).toBe(55);
    request.flush({
      id: 90, historial_clinico_id: 10, cita_id: 55,
      oftalmologo: { id: 3, matricula: 'MP-3', nombres: 'Elena', apellidos: 'Paz', especialidad: null },
      fecha_consulta: '2026-12-08T10:00:00Z', motivo_consulta: 'Consulta',
      anamnesis: 'Hallazgos registrados en CU15.', observaciones: null, estado: true,
    }, { status: 201, statusText: 'Created' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Volver a la fila de atención');
    expect(fixture.nativeElement.textContent).toContain('quedó marcada como Atendida');
  });
});
