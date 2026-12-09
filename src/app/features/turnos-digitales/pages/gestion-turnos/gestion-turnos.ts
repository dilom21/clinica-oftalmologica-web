import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { EMPTY, Subject, catchError, finalize, merge, switchMap, tap, timer } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Sidebar } from '../../../../core/layouts/sidebar/sidebar';
import { MenuService } from '../../../../core/services/menu.service';
import { AuthService } from '../../../autenticacion-seguridad/Auth/services/auth.service';
import { ID_ROL_USUARIO } from '../../../autenticacion-seguridad/Auth/models/auth.models';
import { AgendaService } from '../../../agenda-citas/casos-uso/cu09-consultar-agenda-disponibilidad/services/agenda.service';
import { OftalmologoAgenda } from '../../../agenda-citas/casos-uso/cu09-consultar-agenda-disponibilidad/models/agenda.models';
import { tienePermisoEnMenu, tienePermisoTurnos } from '../../models/turnos-permisos';
import {
  EstadoFiltroFila,
  EstadoTurnoDigital,
  FiltrosFila,
  PERMISOS_TURNOS,
  TurnoFila,
  etiquetaEstadoTurno,
  fechaLocalInput,
} from '../../models/turnos-digitales.models';
import { TurnosDigitalesService } from '../../services/turnos-digitales.service';
import { QrCheckIn } from '../../components/qr-check-in/qr-check-in';

@Component({
  selector: 'app-gestion-turnos',
  standalone: true,
  imports: [Sidebar, QrCheckIn],
  templateUrl: './gestion-turnos.html',
  styleUrl: './gestion-turnos.css',
})
export class GestionTurnos implements OnInit {
  protected readonly sidebarMovilAbierto = signal(false);
  protected readonly fecha = signal(fechaLocalInput());
  protected readonly oftalmologoId = signal('');
  protected readonly estadoFiltro = signal<EstadoFiltroFila>('');
  protected readonly oftalmologos = signal<OftalmologoAgenda[]>([]);
  protected readonly cargandoOftalmologos = signal(true);
  protected readonly errorOftalmologos = signal<string | null>(null);
  protected readonly fila = signal<TurnoFila[]>([]);
  protected readonly cargandoFila = signal(false);
  protected readonly errorFila = signal<string | null>(null);
  protected readonly ultimaActualizacion = signal<Date | null>(null);
  protected readonly qrAbierto = signal(false);
  protected readonly turnoACancelar = signal<TurnoFila | null>(null);
  protected readonly turnoEnCurso = signal<number | null>(null);
  protected readonly llamandoSiguiente = signal(false);
  protected readonly mensajeOperacion = signal<string | null>(null);

  protected readonly puedeRegistrarLlegada = computed(() => this.tiene(PERMISOS_TURNOS.registrarLlegada, 'ESCRITURA'));
  protected readonly puedeLlamarSiguiente = computed(() => this.tiene(PERMISOS_TURNOS.llamarSiguiente, 'ESCRITURA'));
  protected readonly puedeCancelar = computed(() => this.tiene(PERMISOS_TURNOS.cancelarTurno, 'ESCRITURA'));
  protected readonly puedeIniciarAtencion = computed(() =>
    this.authService.obtenerRolIdActual() === ID_ROL_USUARIO.OFTALMOLOGO &&
    this.tiene(PERMISOS_TURNOS.iniciarAtencion, 'ESCRITURA'),
  );
  protected readonly puedeRegistrarConsulta = computed(() =>
    tienePermisoEnMenu(this.menuService.modulos(), PERMISOS_TURNOS.registrarConsulta, 'ESCRITURA'),
  );
  protected readonly puedeConsultarPantalla = computed(() => this.tiene(PERMISOS_TURNOS.consultarPantalla, 'LECTURA'));

  protected readonly filasFiltradas = computed(() => {
    const estado = this.estadoFiltro();
    return estado ? this.fila().filter((turno) => turno.estado === estado) : this.fila();
  });
  protected readonly enEspera = computed(() => this.fila().filter((turno) => turno.estado === 'EN_ESPERA').length);
  protected readonly llamados = computed(() => this.fila().filter((turno) => turno.estado === 'LLAMADO').length);
  protected readonly enAtencion = computed(() => this.fila().filter((turno) => turno.estado === 'EN_ATENCION').length);

  private readonly agendaService = inject(AgendaService);
  private readonly turnosService = inject(TurnosDigitalesService);
  private readonly menuService = inject(MenuService);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly recargarFila$ = new Subject<void>();

  ngOnInit(): void {
    this.menuService.cargar();
    this.cargarOftalmologos();
    this.iniciarActualizacionPeriodica();
  }

  protected alternarSidebar(): void { this.sidebarMovilAbierto.update((abierto) => !abierto); }
  protected cerrarSidebar(): void { this.sidebarMovilAbierto.set(false); }

  protected cambiarFecha(event: Event): void {
    this.fecha.set((event.target as HTMLInputElement).value);
    this.solicitarActualizacion();
  }

  protected cambiarOftalmologo(event: Event): void {
    this.oftalmologoId.set((event.target as HTMLSelectElement).value);
    this.solicitarActualizacion();
  }

  protected cambiarEstado(event: Event): void {
    this.estadoFiltro.set((event.target as HTMLSelectElement).value as EstadoFiltroFila);
  }

  protected solicitarActualizacion(): void {
    this.mensajeOperacion.set(null);
    this.recargarFila$.next();
  }

  protected abrirEscaner(): void { this.qrAbierto.set(true); }
  protected cerrarEscaner(): void { this.qrAbierto.set(false); }

  protected registrarLlegadaCorrecta(respuesta: { numero: number }): void {
    this.solicitarActualizacion();
    this.mensajeOperacion.set(`Llegada registrada. Turno n.º ${respuesta.numero}.`);
  }

  protected llamarSiguiente(): void {
    const filtros = this.obtenerFiltros();
    if (!filtros || this.llamandoSiguiente()) return;
    this.llamandoSiguiente.set(true);
    this.mensajeOperacion.set(null);
    this.turnosService.llamarSiguiente(filtros).pipe(
      finalize(() => this.llamandoSiguiente.set(false)),
    ).subscribe({
      next: ({ turno }) => {
        this.solicitarActualizacion();
        this.mensajeOperacion.set(turno
          ? `Se llamó al turno n.º ${turno.numero ?? '—'}.`
          : 'No hay turnos en espera para los filtros seleccionados.');
      },
      error: (error: unknown) => this.errorFila.set(this.turnosService.mensajeError(error, 'operacion')),
    });
  }

  protected pedirConfirmacionCancelacion(turno: TurnoFila): void {
    if (turno.estado === 'EN_ESPERA' || turno.estado === 'LLAMADO') this.turnoACancelar.set(turno);
  }

  protected cerrarConfirmacionCancelacion(): void { this.turnoACancelar.set(null); }

  protected confirmarCancelacion(): void {
    const turno = this.turnoACancelar();
    if (!turno || this.turnoEnCurso() !== null) return;
    this.turnoEnCurso.set(turno.id);
    this.mensajeOperacion.set(null);
    this.turnosService.cancelarTurno(turno.id).pipe(
      finalize(() => this.turnoEnCurso.set(null)),
    ).subscribe({
      next: () => {
        this.turnoACancelar.set(null);
        this.solicitarActualizacion();
        this.mensajeOperacion.set(`El turno n.º ${turno.numero ?? '—'} fue cancelado.`);
      },
      error: (error: unknown) => this.errorFila.set(this.turnosService.mensajeError(error, 'operacion')),
    });
  }

  protected iniciarAtencion(turno: TurnoFila): void {
    if (turno.estado !== 'LLAMADO' || this.turnoEnCurso() !== null) return;
    this.turnoEnCurso.set(turno.id);
    this.errorFila.set(null);
    this.turnosService.iniciarAtencion(turno.id).pipe(
      finalize(() => this.turnoEnCurso.set(null)),
    ).subscribe({
      next: (actualizado) => {
        void this.router.navigate(['/registrar-consulta-clinica'], {
          queryParams: { cita_id: actualizado.cita_id, volver: 'turnos' },
        });
      },
      error: (error: unknown) => this.errorFila.set(this.turnosService.mensajeError(error, 'operacion')),
    });
  }

  protected abrirConsulta(turno: TurnoFila): void {
    if (turno.estado !== 'EN_ATENCION') return;
    void this.router.navigate(['/registrar-consulta-clinica'], {
      queryParams: { cita_id: turno.cita_id, volver: 'turnos' },
    });
  }

  protected abrirPantalla(): void {
    const filtros = this.obtenerFiltros();
    if (!filtros || !this.puedeConsultarPantalla()) return;
    void this.router.navigate(['/turnos/pantalla'], { queryParams: filtros });
  }

  protected etiquetaEstado(estado: EstadoTurnoDigital): string { return etiquetaEstadoTurno(estado); }

  protected claseEstado(estado: EstadoTurnoDigital): string {
    return `turno-estado--${estado.toLowerCase()}`;
  }

  protected hora(valor: string | null): string {
    if (!valor) return '—';
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? '—' : fecha.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });
  }

  protected cerrarSesion(): void {
    this.authService.logout();
    void this.router.navigate(['/login']);
  }

  private tiene(nombre: string, accion: 'LECTURA' | 'ESCRITURA'): boolean {
    return tienePermisoTurnos(this.menuService.modulos(), nombre, accion);
  }

  private cargarOftalmologos(): void {
    this.agendaService.listarOftalmologos().subscribe({
      next: (oftalmologos) => {
        this.oftalmologos.set(oftalmologos);
        this.cargandoOftalmologos.set(false);
      },
      error: (error: unknown) => {
        this.errorOftalmologos.set(this.turnosService.mensajeError(error, 'fila'));
        this.cargandoOftalmologos.set(false);
      },
    });
  }

  private iniciarActualizacionPeriodica(): void {
    merge(timer(0, 15_000), this.recargarFila$).pipe(
      switchMap(() => {
        const filtros = this.obtenerFiltros();
        if (!filtros) {
          this.fila.set([]);
          this.errorFila.set(null);
          this.ultimaActualizacion.set(null);
          this.cargandoFila.set(false);
          return EMPTY;
        }
        this.cargandoFila.set(true);
        return this.turnosService.consultarFila(filtros).pipe(
          tap((fila) => {
            this.fila.set(fila);
            this.errorFila.set(null);
            this.ultimaActualizacion.set(new Date());
          }),
          catchError((error: unknown) => {
            this.errorFila.set(this.turnosService.mensajeError(error, 'fila'));
            return EMPTY;
          }),
          finalize(() => this.cargandoFila.set(false)),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe();
  }

  private obtenerFiltros(): FiltrosFila | null {
    const oftalmologoId = Number(this.oftalmologoId());
    if (!this.fecha() || !Number.isInteger(oftalmologoId) || oftalmologoId <= 0) return null;
    return { fecha: this.fecha(), oftalmologo_id: oftalmologoId };
  }
}
