import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { PantallaEspera } from './pantalla-espera';

describe('PantallaEspera', () => {
  let fixture: ComponentFixture<PantallaEspera>;
  let http: HttpTestingController;
  const apiUrl = `${environment.apiUrl}/turnos/pantalla`;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PantallaEspera],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({ fecha: '2026-12-08', oftalmologo_id: '3' }) } } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(PantallaEspera);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    fixture.destroy();
  });

  it('muestra números y la identidad profesional recibidos de /pantalla', () => {
    const request = http.expectOne((item) => item.url === apiUrl);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('fecha')).toBe('2026-12-08');
    expect(request.request.params.get('oftalmologo_id')).toBe('3');
    request.flush([{
      fecha: '2026-12-08', oftalmologo_id: 3, oftalmologo_nombre: 'Dra. de prueba',
      numero: 21, estado: 'LLAMADO', llamado_at: '2026-12-08T10:15:00Z',
    }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('21');
    expect(fixture.nativeElement.textContent).toContain('Dra. de prueba');
  });

  it('no renderiza datos personales aunque el servidor adjuntara campos ajenos al esquema', () => {
    const request = http.expectOne((item) => item.url === apiUrl);
    request.flush([{
      fecha: '2026-12-08', oftalmologo_id: 3, oftalmologo_nombre: 'Oftalmología',
      numero: 22, estado: 'LLAMADO', llamado_at: '2026-12-08T10:15:00Z',
      paciente_nombre: 'Nombre confidencial', ci: '12345678', telefono: '70000000',
      paciente_id: 40, cita_id: 50, motivo_consulta: 'dato clínico', qr_payload: 'token-confidencial',
    }]);
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent;
    for (const privado of ['Nombre confidencial', '12345678', '70000000', 'dato clínico', 'token-confidencial']) {
      expect(texto).not.toContain(privado);
    }
    expect(http.match((item) => item.url.endsWith('/fila'))).toHaveLength(0);
  });
});
