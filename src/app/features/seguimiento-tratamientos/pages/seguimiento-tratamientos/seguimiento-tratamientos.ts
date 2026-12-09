import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EMPTY, Observable, expand, forkJoin, reduce } from 'rxjs';
import { Sidebar } from '../../../../core/layouts/sidebar/sidebar';
import { MenuService } from '../../../../core/services/menu.service';
import { HorariosEditorChange, HorariosEditorComponent } from '../../components/horarios-editor/horarios-editor.component';
import {
  Adherencia,
  Pagina,
  PaginaAplicaciones,
  Seguimiento,
  SeguimientoElegible,
  HorarioEntrada,
  EstadoAplicacion,
  EstadoSeguimiento,
  AgrupacionAdherencia,
} from '../../models/seguimiento.models';
import { PERMISOS_SEGUIMIENTO, tienePermisoSeguimiento } from '../../models/seguimiento-permisos';
import { SeguimientoTratamientosService } from '../../services/seguimiento-tratamientos.service';

type ModoModal = 'crear' | 'horarios' | null;

function fechaLocal(dia: Date): string {
  const year = dia.getFullYear();
  const month = `${dia.getMonth() + 1}`.padStart(2, '0');
  const day = `${dia.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function fechaDesdeISO(valor: string): Date | null {
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!coincidencia) return null;
  const [, year, month, day] = coincidencia;
  const fecha = new Date(Number(year), Number(month) - 1, Number(day));
  return fecha.getFullYear() === Number(year) && fecha.getMonth() === Number(month) - 1 && fecha.getDate() === Number(day)
    ? fecha
    : null;
}

export function rangoSeguimientoValido(inicioTexto: string, finTexto: string): boolean {
  const inicio = fechaDesdeISO(inicioTexto);
  const fin = fechaDesdeISO(finTexto);
  if (!inicio || !fin || fin < inicio) return false;
  const dias = Math.round((Date.UTC(fin.getFullYear(), fin.getMonth(), fin.getDate()) -
    Date.UTC(inicio.getFullYear(), inicio.getMonth(), inicio.getDate())) / 86_400_000) + 1;
  return dias <= 90;
}

function fechaVisible(valor: string | null | undefined): string {
  if (!valor) return '—';
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : '—';
}

@Component({
  selector: 'app-seguimiento-tratamientos',
  imports: [CommonModule, ReactiveFormsModule, Sidebar, HorariosEditorComponent],
  templateUrl: './seguimiento-tratamientos.html',
  styleUrl: './seguimiento-tratamientos.css',
})
export class SeguimientoTratamientosPage implements OnInit {
  private readonly api = inject(SeguimientoTratamientosService);
  private readonly menu = inject(MenuService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly sidebarMovilAbierto = signal(false);
  protected readonly cargando = signal(false);
  protected readonly cargandoElegibles = signal(false);
  protected readonly cargandoDatos = signal(false);
  protected readonly operando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errorDatos = signal<string | null>(null);
  protected readonly aviso = signal<string | null>(null);
  protected readonly seguimientos = signal<Seguimiento[]>([]);
  protected readonly todosLosSeguimientos = signal<Seguimiento[]>([]);
  protected readonly elegibles = signal<SeguimientoElegible[]>([]);
  protected readonly pacienteId = signal<number | null>(null);
  protected readonly busquedaPaciente = signal('');
  protected readonly estadoFiltro = signal<EstadoSeguimiento | ''>('');
  protected readonly seguimientoId = signal<number | null>(null);
  protected readonly paginaAplicaciones = signal<PaginaAplicaciones | null>(null);
  protected readonly adherencia = signal<Adherencia | null>(null);
  protected readonly fechaDesde = signal('');
  protected readonly fechaHasta = signal('');
  protected readonly agrupacion = signal<AgrupacionAdherencia>('DIA');
  protected readonly modoModal = signal<ModoModal>(null);
  protected readonly estadoConfirmacion = signal<'SUSPENDIDO' | 'FINALIZADO' | null>(null);
  protected readonly horariosEditorValid = signal(false);
  protected readonly horariosEditor = signal<HorarioEntrada[]>([]);
  protected readonly pacientes = computed(() => {
    const resultado = new Map<number, { id: number; nombres: string; apellidos: string }>();
    for (const item of this.todosLosSeguimientos()) {
      if (item.paciente) resultado.set(item.paciente.id, item.paciente);
    }
    for (const item of this.elegibles()) resultado.set(item.paciente.id, item.paciente);
    return [...resultado.values()].sort((a, b) =>
      `${a.apellidos} ${a.nombres}`.localeCompare(`${b.apellidos} ${b.nombres}`, 'es'),
    );
  });
  protected readonly pacientesFiltrados = computed(() => {
    const termino = this.busquedaPaciente().trim().toLocaleLowerCase('es');
    return this.pacientes().filter((item) =>
      `${item.nombres} ${item.apellidos}`.toLocaleLowerCase('es').includes(termino),
    );
  });
  protected readonly seguimientosFiltrados = computed(() => {
    const filtroPaciente = this.pacienteId();
    const filtroEstado = this.estadoFiltro();
    return this.seguimientos().filter((item) =>
      (filtroPaciente === null || item.paciente?.id === filtroPaciente) &&
      (!filtroEstado || item.estado === filtroEstado),
    );
  });
  protected readonly seleccionado = computed(() =>
    this.seguimientos().find((item) => item.id === this.seguimientoId()) ?? null,
  );
  protected readonly elegiblesDelPaciente = computed(() => {
    const filtro = this.pacienteId();
    return filtro === null ? [] : this.elegibles().filter((item) => item.paciente.id === filtro);
  });
  protected readonly puedeConfigurar = computed(() =>
    tienePermisoSeguimiento(this.menu.modulos(), PERMISOS_SEGUIMIENTO.configurar, 'ESCRITURA'),
  );
  protected readonly puedeModificarHorarios = computed(() =>
    tienePermisoSeguimiento(this.menu.modulos(), PERMISOS_SEGUIMIENTO.horarios, 'ESCRITURA'),
  );
  protected readonly puedeCambiarEstado = computed(() =>
    tienePermisoSeguimiento(this.menu.modulos(), PERMISOS_SEGUIMIENTO.estado, 'ESCRITURA'),
  );

  protected readonly filtros = this.fb.nonNullable.group({
    detalle_receta_id: [0, [Validators.required, Validators.min(1)]],
    fecha_inicio: ['', Validators.required],
    fecha_fin: ['', Validators.required],
    vigencia_desde: ['', Validators.required],
  });

  protected readonly serieGrafico = computed(() => {
    const serie = this.adherencia()?.serie ?? [];
    const max = Math.max(1, ...serie.map((punto) => punto.totales.total_evaluable));
    return serie.map((punto) => ({
      ...punto,
      ancho: Math.max(3, punto.totales.total_evaluable / max * 100),
      realizadasFlex: punto.totales.realizadas,
      omitidasFlex: punto.totales.omitidas,
      vencidasFlex: punto.totales.vencidas_sin_confirmacion,
    }));
  });

  private ultimaCargaDatos = 0;

  constructor() {
    const hoy = new Date();
    const desde = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 6);
    this.fechaDesde.set(fechaLocal(desde));
    this.fechaHasta.set(fechaLocal(hoy));
    this.menu.cargar();
  }

  ngOnInit(): void {
    this.cargarElegibles();
    this.cargarSeguimientos(true);
  }

  protected alternarSidebar(): void { this.sidebarMovilAbierto.update((valor) => !valor); }
  protected cerrarSidebar(): void { this.sidebarMovilAbierto.set(false); }

  protected nombrePaciente(id: number | null): string {
    if (id === null) return 'Todos los pacientes';
    const paciente = this.pacientes().find((item) => item.id === id);
    return paciente ? `${paciente.nombres} ${paciente.apellidos}` : 'Paciente autorizado';
  }

  protected buscar(event: Event): void {
    this.busquedaPaciente.set((event.target as HTMLInputElement).value);
  }

  protected seleccionarPaciente(event: Event): void {
    const id = Number((event.target as HTMLSelectElement).value);
    this.pacienteId.set(id > 0 ? id : null);
    this.seguimientoId.set(null);
    this.cargarSeguimientos();
  }

  protected seleccionarEstado(event: Event): void {
    const valor = (event.target as HTMLSelectElement).value as EstadoSeguimiento | '';
    this.estadoFiltro.set(valor);
    this.cargarSeguimientos();
  }

  protected seleccionarSeguimiento(event: Event): void {
    const id = Number((event.target as HTMLSelectElement).value);
    this.seguimientoId.set(id > 0 ? id : null);
    this.cargarDatosSeleccionados();
  }

  protected cambiarFecha(desde: boolean, event: Event): void {
    const valor = (event.target as HTMLInputElement).value;
    if (desde) this.fechaDesde.set(valor);
    else this.fechaHasta.set(valor);
    if (this.rangoFechasValido()) this.cargarDatosSeleccionados();
  }

  protected cambiarAgrupacion(event: Event): void {
    this.agrupacion.set((event.target as HTMLSelectElement).value as AgrupacionAdherencia);
    this.cargarAdherencia();
  }

  protected formatoFecha(valor: string | null | undefined): string { return fechaVisible(valor); }
  protected hoy(): string { return fechaLocal(new Date()); }
  protected manana(): string {
    const hoy = new Date();
    return fechaLocal(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1));
  }
  protected nombreDia(dia: number): string {
    return ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'][dia] ?? 'Día no disponible';
  }
  protected seleccionarElegible(): SeguimientoElegible | null {
    const id = Number(this.filtros.controls.detalle_receta_id.value);
    return this.elegiblesDelPaciente().find((item) => item.detalle.id === id) ?? null;
  }
  protected etiquetaAplicacion(estado: EstadoAplicacion): string {
    const etiquetas: Record<EstadoAplicacion, string> = {
      PENDIENTE: 'Pendiente', REALIZADA: 'Realizada', OMITIDA: 'Omitida',
      ANULADA: 'Anulada', FUTURA: 'Futura', VENCIDA_SIN_CONFIRMACION: 'Vencida sin confirmación',
    };
    return etiquetas[estado];
  }
  protected fechaHoraVisible(valor: string | null): string {
    if (!valor) return '—';
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? '—' : fecha.toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' });
  }
  protected fechaFinValida(): boolean {
    return rangoSeguimientoValido(
      this.filtros.controls.fecha_inicio.value,
      this.filtros.controls.fecha_fin.value,
    );
  }

  protected mensajeFecha(): string | null {
    if (!this.filtros.controls.fecha_inicio.value || !this.filtros.controls.fecha_fin.value) return null;
    const inicio = fechaDesdeISO(this.filtros.controls.fecha_inicio.value);
    const fin = fechaDesdeISO(this.filtros.controls.fecha_fin.value);
    if (!inicio || !fin || fin < inicio) return 'La fecha final debe ser igual o posterior a la fecha inicial.';
    return this.fechaFinValida() ? null : 'La duración máxima permitida es de 90 días calendario inclusivos.';
  }

  protected esHoyOPosterior(valor: string): boolean {
    const fecha = fechaDesdeISO(valor);
    const hoy = fechaDesdeISO(fechaLocal(new Date()));
    return !!fecha && !!hoy && fecha >= hoy;
  }

  protected totalEvaluable(): number { return this.adherencia()?.totales.total_evaluable ?? 0; }
  protected porcentaje(): number | null { return this.adherencia()?.totales.porcentaje ?? null; }

  protected abrirCrear(): void {
    if (!this.puedeConfigurar()) return;
    const hoy = fechaLocal(new Date());
    const fin = fechaLocal(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate() + 29));
    this.filtros.reset({ detalle_receta_id: 0, fecha_inicio: hoy, fecha_fin: fin, vigencia_desde: hoy });
    this.horariosEditor.set([]);
    this.horariosEditorValid.set(false);
    this.aviso.set(null);
    this.modoModal.set('crear');
  }

  protected seleccionarPacienteModal(event: Event): void {
    const id = Number((event.target as HTMLSelectElement).value);
    this.pacienteId.set(id > 0 ? id : null);
    this.filtros.controls.detalle_receta_id.setValue(0);
  }

  protected abrirEditarHorarios(): void {
    const seguimiento = this.seleccionado();
    if (!seguimiento || seguimiento.estado !== 'ACTIVO' || !this.puedeModificarHorarios()) return;
    const hoy = new Date();
    const manana = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1);
    const actuales = seguimiento.horarios.map((horario) => ({
      dia_semana: horario.dia_semana,
      hora_local: horario.hora_local.slice(0, 5),
    }));
    this.horariosEditor.set(actuales);
    this.horariosEditorValid.set(actuales.length > 0);
    this.filtros.patchValue({ vigencia_desde: fechaLocal(manana) });
    this.aviso.set(null);
    this.modoModal.set('horarios');
  }

  protected recibirHorarios(cambio: HorariosEditorChange): void {
    this.horariosEditor.set(cambio.horarios);
    this.horariosEditorValid.set(cambio.valido);
  }

  protected cerrarModal(): void {
    if (!this.operando()) this.modoModal.set(null);
  }

  protected confirmarFormulario(): void {
    const modo = this.modoModal();
    const seguimiento = this.seleccionado();
    if (!modo || this.operando()) return;
    this.filtros.markAllAsTouched();
    if (!this.horariosEditorValid() || !this.horariosEditor().length) {
      this.aviso.set('Completa al menos un horario con hora y días de administración.');
      return;
    }
    if (modo === 'crear') {
      const inicio = this.filtros.controls.fecha_inicio.value;
      const fin = this.filtros.controls.fecha_fin.value;
      if (this.pacienteId() === null) {
        this.aviso.set('Selecciona un paciente autorizado para consultar sus recetas elegibles.');
        return;
      }
      if (!this.seleccionarElegible()) {
        this.aviso.set('Selecciona un detalle de receta elegible del paciente.');
        return;
      }
      if (this.filtros.invalid || !this.fechaFinValida() || !this.esHoyOPosterior(inicio)) {
        this.aviso.set(this.mensajeFecha() ?? 'La fecha de inicio no puede ser anterior al día de hoy.');
        return;
      }
      const datos = {
        detalle_receta_id: this.seleccionarElegible()!.detalle.id,
        fecha_inicio: inicio,
        fecha_fin: fin,
        horarios: this.horariosEditor(),
      };
      this.operando.set(true);
      this.api.crear(datos).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (creado) => {
          this.operando.set(false);
          this.modoModal.set(null);
          this.seguimientoId.set(creado.id);
          this.aviso.set('Seguimiento activado y aplicaciones futuras programadas.');
          if (creado.paciente) this.pacienteId.set(creado.paciente.id);
          this.cargarSeguimientos();
        },
        error: (error: unknown) => {
          this.operando.set(false);
          this.aviso.set(this.api.mensajeError(error));
        },
      });
      return;
    }
    if (!seguimiento || this.filtros.invalid || !this.horariosEditorValid()) return;
    const vigencia = this.filtros.controls.vigencia_desde.value;
    const manana = new Date();
    manana.setHours(0, 0, 0, 0);
    manana.setDate(manana.getDate() + 1);
    const fechaVigencia = fechaDesdeISO(vigencia);
    const finSeguimiento = fechaDesdeISO(seguimiento.fecha_fin);
    if (!fechaVigencia || fechaVigencia < manana || !finSeguimiento || fechaVigencia > finSeguimiento) {
      this.aviso.set('La vigencia debe iniciar desde mañana y dentro del período del seguimiento.');
      return;
    }
    this.operando.set(true);
    this.api.actualizarHorarios(seguimiento.id, {
      vigencia_desde: vigencia,
      version: seguimiento.version,
      horarios: this.horariosEditor(),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (actualizado) => {
        this.operando.set(false);
        this.modoModal.set(null);
        this.aviso.set('Los horarios futuros fueron actualizados. El historial y la receta se conservaron.');
        this.seguimientoId.set(actualizado.id);
        this.cargarSeguimientos();
      },
      error: (error: unknown) => {
        this.operando.set(false);
        this.aviso.set(this.api.mensajeError(error));
        if (error instanceof HttpErrorResponse && error.status === 409) this.cargarSeguimientos();
      },
    });
  }

  protected pedirConfirmacionEstado(estado: 'SUSPENDIDO' | 'FINALIZADO'): void {
    const seguimiento = this.seleccionado();
    if (!seguimiento || seguimiento.estado !== 'ACTIVO' || !this.puedeCambiarEstado()) return;
    this.estadoConfirmacion.set(estado);
  }

  protected cerrarConfirmacion(): void { if (!this.operando()) this.estadoConfirmacion.set(null); }

  protected confirmarEstado(): void {
    const seguimiento = this.seleccionado();
    const estado = this.estadoConfirmacion();
    if (!seguimiento || !estado || this.operando()) return;
    this.operando.set(true);
    this.api.actualizarEstado(seguimiento.id, estado, seguimiento.version)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.operando.set(false);
          this.estadoConfirmacion.set(null);
          this.aviso.set(`Seguimiento ${estado === 'SUSPENDIDO' ? 'suspendido' : 'finalizado'}. El historial se conserva.`);
          this.cargarSeguimientos();
        },
        error: (error: unknown) => {
          this.operando.set(false);
          this.aviso.set(this.api.mensajeError(error));
          this.estadoConfirmacion.set(null);
          if (error instanceof HttpErrorResponse && error.status === 409) this.cargarSeguimientos();
        },
      });
  }

  protected refrescar(): void {
    this.cargarElegibles();
    this.cargarSeguimientos();
    this.cargarDatosSeleccionados();
  }

  protected cargarDatosSeleccionados(): void {
    const seguimiento = this.seleccionado();
    if (!seguimiento || !this.rangoFechasValido()) return;
    const carga = ++this.ultimaCargaDatos;
    this.cargandoDatos.set(true);
    this.errorDatos.set(null);
    forkJoin({
      aplicaciones: this.api.aplicaciones(seguimiento.id, this.fechaDesde(), this.fechaHasta()),
      adherencia: this.api.adherencia(seguimiento.id, this.fechaDesde(), this.fechaHasta(), this.agrupacion()),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (resultado) => {
        if (carga !== this.ultimaCargaDatos) return;
        this.paginaAplicaciones.set(resultado.aplicaciones);
        this.adherencia.set(resultado.adherencia);
        this.cargandoDatos.set(false);
      },
      error: (error: unknown) => {
        if (carga !== this.ultimaCargaDatos) return;
        this.errorDatos.set(this.api.mensajeError(error));
        this.cargandoDatos.set(false);
      },
    });
  }

  private cargarAdherencia(): void {
    const seguimiento = this.seleccionado();
    if (!seguimiento || !this.rangoFechasValido()) return;
    this.api.adherencia(seguimiento.id, this.fechaDesde(), this.fechaHasta(), this.agrupacion())
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (resultado) => this.adherencia.set(resultado),
        error: (error: unknown) => this.errorDatos.set(this.api.mensajeError(error)),
      });
  }

  private rangoFechasValido(): boolean {
    const desde = fechaDesdeISO(this.fechaDesde());
    const hasta = fechaDesdeISO(this.fechaHasta());
    return !!desde && !!hasta && hasta >= desde && hasta.getTime() - desde.getTime() <= 365 * 86_400_000;
  }

  private cargarElegibles(): void {
    this.cargandoElegibles.set(true);
    this.listarTodas((pagina) => this.api.elegibles(pagina)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (items) => { this.elegibles.set(items); this.cargandoElegibles.set(false); },
      error: (error: unknown) => { this.cargandoElegibles.set(false); this.error.set(this.api.mensajeError(error)); },
    });
  }

  private cargarSeguimientos(inicial = false): void {
    this.cargando.set(true);
    this.error.set(null);
    const filtros = inicial ? {} : { pacienteId: this.pacienteId() ?? undefined, estado: this.estadoFiltro() || undefined };
    this.listarTodas((pagina) => this.api.listar(pagina, 100, filtros)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (items) => {
        if (inicial) this.todosLosSeguimientos.set(items);
        this.seguimientos.set(items);
        const idActual = this.seguimientoId();
        if (!items.some((item) => item.id === idActual)) this.seguimientoId.set(items[0]?.id ?? null);
        this.cargando.set(false);
        if (this.seguimientoId()) this.cargarDatosSeleccionados();
      },
      error: (error: unknown) => { this.cargando.set(false); this.error.set(this.api.mensajeError(error)); },
    });
  }

  private listarTodas<T>(cargar: (pagina: number) => Observable<Pagina<T>>): Observable<T[]> {
    return cargar(1).pipe(
      expand((pagina) => pagina.pagina * pagina.tamano_pagina < pagina.total
        ? cargar(pagina.pagina + 1)
        : EMPTY),
      reduce((acumulado, pagina) => acumulado.concat(pagina.items), [] as T[]),
    );
  }
}
