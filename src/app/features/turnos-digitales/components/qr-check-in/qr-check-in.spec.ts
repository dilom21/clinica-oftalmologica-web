import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CamaraQrService } from '../../services/camara-qr.service';
import { QrCheckIn } from './qr-check-in';

describe('QrCheckIn', () => {
  let fixture: ComponentFixture<QrCheckIn>;
  let http: HttpTestingController;
  let leerCodigo: ((codigo: string) => void) | undefined;
  const detener = vi.fn();
  const controles = { stop: detener };
  const cameraStub = {
    solicitarCamaras: vi.fn(),
    iniciar: vi.fn((_video: HTMLVideoElement, _deviceId: string | undefined, callback: (codigo: string) => void) => {
      leerCodigo = callback;
      return Promise.resolve(controles);
    }),
  };

  beforeEach(async () => {
    leerCodigo = undefined;
    detener.mockClear();
    cameraStub.solicitarCamaras.mockReset();
    cameraStub.iniciar.mockClear();
    await TestBed.configureTestingModule({
      imports: [QrCheckIn],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        { provide: CamaraQrService, useValue: cameraStub },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(QrCheckIn);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    fixture.destroy();
  });

  it('informa cuando el navegador niega la cámara y conserva el ingreso manual', async () => {
    const error = Object.assign(new Error('permission denied'), { name: 'NotAllowedError' });
    cameraStub.solicitarCamaras.mockRejectedValue(error);
    (fixture.nativeElement.querySelector('.qr-modal__camera button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Se denegó el permiso de cámara');
    expect(fixture.nativeElement.querySelector('#codigo-qr')).toBeTruthy();
    expect(http.match(() => true)).toHaveLength(0);
  });

  it('maneja código expirado con el mensaje correspondiente del backend', () => {
    const input = fixture.nativeElement.querySelector('#codigo-qr') as HTMLTextAreaElement;
    input.value = 'tqr:v1:codigo-expirado-de-prueba-suficientemente-largo';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('form button') as HTMLButtonElement).click();
    const request = http.expectOne((item) => item.url.endsWith('/turnos/check-in'));
    expect(request.request.body.qr_payload).toBe(input.value);
    request.flush({ detail: 'expired' }, { status: 410, statusText: 'Gone' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('El código QR expiró');
  });

  it('rechaza lectura repetida mientras procesa el código y presenta el número asignado', async () => {
    cameraStub.solicitarCamaras.mockResolvedValue([{ deviceId: 'cam-1', label: 'Cámara frontal' }] as MediaDeviceInfo[]);
    (fixture.nativeElement.querySelector('.qr-modal__camera button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    const codigo = 'tqr:v1:token-unico-de-prueba-con-longitud-valida';
    leerCodigo?.(codigo);
    leerCodigo?.(codigo);
    const requests = http.match((item) => item.url.endsWith('/turnos/check-in'));
    expect(requests).toHaveLength(1);
    expect(requests[0].request.body.qr_payload).toBe(codigo);
    requests[0].flush({
      id: 4, cita_id: 8, oftalmologo_id: 2, numero: 19, estado: 'EN_ESPERA',
      fecha: '2026-12-08', llegada_at: '2026-12-08T10:00:00Z', pacientes_delante: 1,
      paciente_nombre: 'Paciente de prueba',
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Turno registrado');
    expect(fixture.nativeElement.textContent).toContain('N.º 19');
    expect(detener).toHaveBeenCalled();
  });

  it('ofrece ingreso manual cuando el dispositivo no tiene cámara', async () => {
    cameraStub.solicitarCamaras.mockRejectedValue(new Error('CAMARA_NO_DISPONIBLE'));
    (fixture.nativeElement.querySelector('.qr-modal__camera button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('no tiene una cámara disponible');
  });
});
