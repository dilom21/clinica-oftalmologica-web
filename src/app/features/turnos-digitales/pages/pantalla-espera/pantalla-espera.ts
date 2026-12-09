import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, catchError, EMPTY, finalize, merge, switchMap, tap, timer } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PantallaTurno, fechaLocalInput } from '../../models/turnos-digitales.models';
import { TurnosDigitalesService } from '../../services/turnos-digitales.service';

@Component({
  selector: 'app-pantalla-espera',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './pantalla-espera.html',
  styleUrl: './pantalla-espera.css',
})
export class PantallaEspera implements OnInit {
  protected readonly fecha = signal(fechaLocalInput());
  protected readonly oftalmologoId = signal('');
  protected readonly turnos = signal<PantallaTurno[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly cargando = signal(false);
  protected readonly configurada = signal(false);
  protected readonly ultimaActualizacion = signal<Date | null>(null);
  protected readonly ahora = signal(new Date());
  protected readonly turnoLlamado = computed(() => this.turnos().find((turno) => turno.estado === 'LLAMADO') ?? null);
  protected readonly turnosEnAtencion = computed(() => this.turnos().filter((turno) => turno.estado === 'EN_ATENCION'));

  private readonly route = inject(ActivatedRoute);
  private readonly document = inject(DOCUMENT);
  private readonly turnosService = inject(TurnosDigitalesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly refrescar$ = new Subject<void>();
  private pollingIniciado = false;

  ngOnInit(): void {
    const query = this.route.snapshot.queryParamMap;
    const fecha = query.get('fecha');
    const oftalmologoId = Number(query.get('oftalmologo_id'));
    if (fecha) this.fecha.set(fecha);
    if (Number.isInteger(oftalmologoId) && oftalmologoId > 0) {
      this.oftalmologoId.set(String(oftalmologoId));
      this.configurarPantalla();
    }

    timer(0, 1_000).pipe(
      tap(() => this.ahora.set(new Date())),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe();
  }

  protected cambiarFecha(event: Event): void { this.fecha.set((event.target as HTMLInputElement).value); }
  protected cambiarOftalmologo(event: Event): void { this.oftalmologoId.set((event.target as HTMLInputElement).value); }

  protected mostrarPantalla(event: Event): void {
    event.preventDefault();
    const id = Number(this.oftalmologoId());
    if (!this.fecha() || !Number.isInteger(id) || id <= 0) {
      this.error.set('Indica una fecha y un identificador de oftalmólogo válido para consultar la pantalla.');
      return;
    }
    this.error.set(null);
    this.configurarPantalla();
  }

  protected async pantallaCompleta(): Promise<void> {
    const elemento = this.document.documentElement as HTMLElement & { requestFullscreen?: () => Promise<void> };
    if (!elemento.requestFullscreen) {
      this.error.set('Este navegador no permite activar la pantalla completa.');
      return;
    }
    try {
      await elemento.requestFullscreen();
    } catch {
      this.error.set('No se pudo activar la pantalla completa. Usa el menú del navegador para intentarlo.');
    }
  }

  protected actualizarAhora(): string {
    return this.ahora().toLocaleString('es-BO', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
  }

  protected horaLlamado(fecha: string): string {
    const valor = new Date(fecha);
    return Number.isNaN(valor.getTime()) ? '—' : valor.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });
  }

  private configurarPantalla(): void {
    this.configurada.set(true);
    if (!this.pollingIniciado) {
      this.pollingIniciado = true;
      merge(timer(10_000, 10_000), this.refrescar$).pipe(
        switchMap(() => {
          const oftalmologoId = Number(this.oftalmologoId());
          if (!this.fecha() || !Number.isInteger(oftalmologoId) || oftalmologoId <= 0) return EMPTY;
          this.cargando.set(true);
          return this.turnosService.consultarPantalla({ fecha: this.fecha(), oftalmologo_id: oftalmologoId }).pipe(
            tap((turnos) => {
              this.turnos.set(turnos);
              this.error.set(null);
              this.ultimaActualizacion.set(new Date());
            }),
            catchError((error: unknown) => {
              this.error.set(this.turnosService.mensajeError(error, 'pantalla'));
              return EMPTY;
            }),
            finalize(() => this.cargando.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      ).subscribe();
      this.refrescar$.next();
    } else {
      this.refrescar$.next();
    }
  }
}
