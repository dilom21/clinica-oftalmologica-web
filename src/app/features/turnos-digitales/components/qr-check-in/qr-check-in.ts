import { Component, ElementRef, EventEmitter, OnDestroy, Output, ViewChild, inject, signal } from '@angular/core';
import { IScannerControls } from '@zxing/browser';
import { CheckInResponse } from '../../models/turnos-digitales.models';
import { CamaraQrService } from '../../services/camara-qr.service';
import { TurnosDigitalesService } from '../../services/turnos-digitales.service';

@Component({
  selector: 'app-qr-check-in',
  standalone: true,
  templateUrl: './qr-check-in.html',
  styleUrl: './qr-check-in.css',
})
export class QrCheckIn implements OnDestroy {
  @Output() readonly cerrar = new EventEmitter<void>();
  @Output() readonly registrado = new EventEmitter<CheckInResponse>();
  @ViewChild('video') private video?: ElementRef<HTMLVideoElement>;

  protected readonly camaras = signal<MediaDeviceInfo[]>([]);
  protected readonly camaraSeleccionada = signal('');
  protected readonly iniciandoCamara = signal(false);
  protected readonly camaraActiva = signal(false);
  protected readonly procesando = signal(false);
  protected readonly codigoManual = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly resultado = signal<CheckInResponse | null>(null);

  private readonly camaraService = inject(CamaraQrService);
  private readonly turnosService = inject(TurnosDigitalesService);
  private controles: IScannerControls | null = null;

  async activarCamara(): Promise<void> {
    if (this.iniciandoCamara() || this.camaraActiva() || this.procesando()) return;
    if (!this.esContextoSeguro()) {
      this.error.set('La cámara requiere HTTPS o un servidor local en localhost. Puedes usar el registro manual.');
      return;
    }

    this.iniciandoCamara.set(true);
    this.error.set(null);
    try {
      const dispositivos = await this.camaraService.solicitarCamaras();
      this.camaras.set(dispositivos);
      if (dispositivos.length === 0) {
        this.error.set('No se encontró una cámara disponible. Puedes ingresar el código manualmente.');
        return;
      }
      const seleccionado = this.camaraSeleccionada() || dispositivos[0].deviceId;
      this.camaraSeleccionada.set(seleccionado);
      await this.iniciarLectura(seleccionado);
    } catch (error: unknown) {
      this.error.set(this.mensajeErrorCamara(error));
      this.detenerCamara();
    } finally {
      this.iniciandoCamara.set(false);
    }
  }

  async cambiarCamara(event: Event): Promise<void> {
    const deviceId = (event.target as HTMLSelectElement).value;
    this.camaraSeleccionada.set(deviceId);
    if (!deviceId || !this.camaraActiva() || this.procesando()) return;
    this.detenerCamara();
    try {
      await this.iniciarLectura(deviceId);
    } catch (error: unknown) {
      this.error.set(this.mensajeErrorCamara(error));
      this.detenerCamara();
    }
  }

  cambiarCodigo(event: Event): void {
    this.codigoManual.set((event.target as HTMLInputElement).value);
  }

  registrarCodigoManual(event: Event): void {
    event.preventDefault();
    const codigo = this.codigoManual();
    if (codigo.trim().length === 0) {
      this.error.set('Ingresa el contenido completo del código QR.');
      return;
    }
    this.enviarCodigo(codigo);
  }

  cerrarModal(): void {
    if (this.procesando()) return;
    this.detenerCamara();
    this.cerrar.emit();
  }

  ngOnDestroy(): void {
    this.detenerCamara();
  }

  private async iniciarLectura(deviceId: string): Promise<void> {
    const elemento = this.video?.nativeElement;
    if (!elemento) throw new Error('CAMARA_NO_DISPONIBLE');
    this.controles = await this.camaraService.iniciar(elemento, deviceId, (codigo) => {
      if (!this.procesando()) this.enviarCodigo(codigo);
    });
    this.camaraActiva.set(true);
  }

  private enviarCodigo(codigo: string): void {
    if (this.procesando()) return;
    this.procesando.set(true);
    this.error.set(null);
    this.resultado.set(null);
    this.detenerCamara();

    this.turnosService.registrarLlegada({ qr_payload: codigo }).subscribe({
      next: (respuesta) => {
        this.resultado.set(respuesta);
        this.codigoManual.set('');
        this.registrado.emit(respuesta);
        this.procesando.set(false);
      },
      error: (error: unknown) => {
        this.error.set(this.turnosService.mensajeError(error, 'check-in'));
        this.codigoManual.set('');
        this.procesando.set(false);
      },
    });
  }

  private detenerCamara(): void {
    this.controles?.stop();
    this.controles = null;
    this.camaraActiva.set(false);
  }

  private esContextoSeguro(): boolean {
    return typeof window === 'undefined' || window.isSecureContext || window.location.hostname === 'localhost';
  }

  private mensajeErrorCamara(error: unknown): string {
    const nombre = typeof error === 'object' && error !== null && 'name' in error
      ? String((error as { name: unknown }).name)
      : '';
    if (nombre === 'NotAllowedError' || nombre === 'PermissionDeniedError' || nombre === 'SecurityError') {
      return 'Se denegó el permiso de cámara. Habilítalo en el navegador o registra el código manualmente.';
    }
    if (nombre === 'NotFoundError' || nombre === 'DevicesNotFoundError' || error instanceof Error && error.message === 'CAMARA_NO_DISPONIBLE') {
      return 'Este dispositivo no tiene una cámara disponible. Puedes ingresar el código manualmente.';
    }
    if (nombre === 'NotReadableError' || nombre === 'TrackStartError') {
      return 'La cámara está ocupada por otra aplicación. Ciérrala e intenta nuevamente.';
    }
    return 'No se pudo iniciar la cámara en este navegador. Puedes ingresar el código manualmente.';
  }
}
