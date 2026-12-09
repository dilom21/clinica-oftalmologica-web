import { DOCUMENT } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, forkJoin, map, Observable, of, Subscription } from 'rxjs';
import { Sidebar } from '../../../../../core/layouts/sidebar/sidebar';
import { MenuService } from '../../../../../core/services/menu.service';
import { AuthService } from '../../../../autenticacion-seguridad/Auth/services/auth.service';
import { OftalmologoAgenda } from '../../../casos-uso/cu09-consultar-agenda-disponibilidad/models/agenda.models';
import { IndicadoresListaEspera } from '../../components/indicadores-lista-espera/indicadores-lista-espera';
import { DetalleListaEspera } from '../../components/detalle-lista-espera/detalle-lista-espera';
import { ListaEsperaService } from '../../services/lista-espera.service';
import { ListaEsperaAcceso } from '../../services/lista-espera-acceso.service';
import {
  esSolicitud,
  ESTADOS_OFERTA,
  ESTADOS_SOLICITUD,
  ETIQUETAS,
  EstadoOferta,
  EstadoSolicitud,
  fechaAgenda,
  FiltrosEspera,
  IndicadoresEspera,
  instanteLocal,
  interpretarError,
  OfertaEspera,
  PaginaEspera,
  RegistroEspera,
  segundosRestantes,
  SolicitudEspera,
  VistaEspera,
} from '../../models/lista-espera.models';

@Component({
  selector: 'app-lista-espera',
  imports: [ReactiveFormsModule, Sidebar, IndicadoresListaEspera, DetalleListaEspera],
  templateUrl: './lista-espera.html',
  styleUrl: './lista-espera.css',
})
export class ListaEspera {
  private readonly api = inject(ListaEsperaService);
  private readonly auth = inject(AuthService);
  readonly menu = inject(MenuService);
  readonly acceso = inject(ListaEsperaAcceso);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);
  readonly filtros = this.fb.nonNullable.group({
    oftalmologo_id: ['', Validators.pattern(/^[1-9]\d*$/)],
    fecha: [''],
    estado: [''],
    fecha_desde: [''],
    fecha_hasta: [''],
  });
  readonly vista = signal<VistaEspera>('solicitudes');
  readonly pagina = signal(1);
  readonly tamano = signal(20);
  readonly resultado = signal<PaginaEspera<RegistroEspera> | null>(null);
  readonly indicadores = signal<IndicadoresEspera | null>(null);
  readonly oftalmologos = signal<OftalmologoAgenda[]>([]);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);
  readonly denegado = signal(false);
  readonly errorIndicadores = signal<string | null>(null);
  readonly errorCatalogo = signal(false);
  readonly aviso = signal<string | null>(null);
  readonly ultimaActualizacion = signal<string | null>(null);
  readonly detalle = signal<RegistroEspera | null>(null);
  readonly modo = signal<'detalle' | 'cancelar'>('detalle');
  readonly guardando = signal(false);
  readonly errorOperacion = signal<string | null>(null);
  readonly sidebarAbierto = signal(false);
  readonly servidor = signal(Number.NaN);
  readonly estados = computed(() =>
    this.vista() === 'solicitudes' ? ESTADOS_SOLICITUD : ESTADOS_OFERTA,
  );
  readonly solicitudes = computed(() => (this.resultado()?.items ?? []).filter(esSolicitud));
  readonly ofertas = computed(() =>
    (this.resultado()?.items ?? []).filter((r): r is OfertaEspera => !esSolicitud(r)),
  );
  readonly etiqueta = ETIQUETAS;
  readonly fecha = fechaAgenda;
  readonly instante = instanteLocal;
  private peticion?: Subscription;
  private catalogo?: Subscription;
  private escritura?: Subscription;
  private revision = -1;
  private numero = 0;
  private aplicada: FiltrosEspera = {};
  private baseServidor = Number.NaN;
  private baseReloj = 0;
  private ultimaConsulta = 0;
  private readonly vencimientos = new Set<string>();
  private destruido = false;

  constructor() {
    effect(() => {
      const revision = this.auth.revisionSesion(),
        permiso = this.acceso.lectura(),
        estado = this.menu.estado();
      untracked(() => this.contexto(revision, permiso, estado));
    });
    this.auth.sincronizarSesion();
    this.menu.cargar();
    const timer = setInterval(() => this.tick(), 1000);
    const visible = () => {
      if (!this.doc.hidden) this.actualizar(true);
    };
    this.doc.addEventListener('visibilitychange', visible);
    this.destroyRef.onDestroy(() => {
      this.destruido = true;
      clearInterval(timer);
      this.doc.removeEventListener('visibilitychange', visible);
      this.limpiar();
    });
  }

  private contexto(revision: number, permiso: boolean, estado: string): void {
    if (revision !== this.revision) {
      this.limpiar();
      this.revision = revision;
      this.denegado.set(false);
      this.aplicada = {};
      this.filtros.reset();
      this.pagina.set(1);
      this.tamano.set(20);
    }
    if (!permiso) {
      this.limpiar();
      return;
    }
    if (estado === 'listo' && !this.resultado() && !this.cargando() && !this.error()) {
      this.actualizar();
      this.cargarCatalogo();
    }
  }
  private limpiar(): void {
    this.numero++;
    this.peticion?.unsubscribe();
    this.catalogo?.unsubscribe();
    this.escritura?.unsubscribe();
    this.resultado.set(null);
    this.indicadores.set(null);
    this.oftalmologos.set([]);
    this.detalle.set(null);
    this.guardando.set(false);
    this.cargando.set(false);
    this.error.set(null);
    this.errorIndicadores.set(null);
    this.errorCatalogo.set(false);
    this.errorOperacion.set(null);
    this.aviso.set(null);
    this.ultimaActualizacion.set(null);
    this.baseServidor = Number.NaN;
    this.servidor.set(Number.NaN);
    this.vencimientos.clear();
  }
  private vigente(revision: number, numero?: number): boolean {
    return (
      !this.destruido &&
      !this.denegado() &&
      this.auth.esSesionActual(revision) &&
      !!this.auth.tenantCode() &&
      this.acceso.lectura() &&
      (numero === undefined || numero === this.numero)
    );
  }
  private cargarCatalogo(): void {
    this.catalogo?.unsubscribe();
    const revision = this.revision;
    this.catalogo = this.api.oftalmologos().subscribe({
      next: (rows) => {
        if (this.vigente(revision)) this.oftalmologos.set(rows);
      },
      error: () => {
        if (this.vigente(revision)) this.errorCatalogo.set(true);
      },
    });
  }
  aplicar(): void {
    if (this.guardando()) return;
    const f = this.filtros.getRawValue();
    if (
      this.filtros.invalid ||
      (this.vista() === 'reasignaciones' &&
        f.fecha_desde &&
        f.fecha_hasta &&
        f.fecha_desde > f.fecha_hasta)
    ) {
      this.error.set('Revisa el identificador del oftalmólogo y el orden de las fechas.');
      return;
    }
    this.aplicada = {
      ...(f.oftalmologo_id ? { oftalmologo_id: Number(f.oftalmologo_id) } : {}),
      ...(this.vista() === 'reasignaciones'
        ? {
            ...(f.fecha_desde ? { fecha_desde: f.fecha_desde } : {}),
            ...(f.fecha_hasta ? { fecha_hasta: f.fecha_hasta } : {}),
          }
        : {
            ...(f.fecha ? { fecha: f.fecha } : {}),
            ...(f.estado ? { estado: f.estado as EstadoSolicitud | EstadoOferta } : {}),
          }),
    };
    this.pagina.set(1);
    this.resultado.set(null);
    this.detalle.set(null);
    this.actualizar();
  }
  limpiarFiltros(): void {
    this.filtros.reset();
    this.aplicar();
  }
  cambiarVista(vista: VistaEspera): void {
    if (this.guardando() || vista === this.vista()) return;
    this.vista.set(vista);
    this.filtros.controls.estado.setValue('');
    this.aplicar();
  }
  seleccionarVista(value: string): void {
    if (value === 'solicitudes' || value === 'ofertas' || value === 'reasignaciones')
      this.cambiarVista(value);
  }
  cambiarPagina(page: number): void {
    if (this.guardando() || page < 1 || page > (this.resultado()?.total_pages ?? 1)) return;
    this.pagina.set(page);
    this.detalle.set(null);
    this.actualizar();
  }
  cambiarTamano(value: string): void {
    const size = Number(value);
    if (![10, 20, 50, 100].includes(size) || this.guardando()) return;
    this.tamano.set(size);
    this.pagina.set(1);
    this.actualizar();
  }
  seleccionarTamano(event: Event): void {
    if (event.target instanceof HTMLSelectElement) this.cambiarTamano(event.target.value);
  }
  actualizar(automatica = false): void {
    this.auth.sincronizarSesion();
    if (
      !this.vigente(this.revision) ||
      this.guardando() ||
      (automatica && (this.doc.hidden || this.cargando()))
    )
      return;
    this.peticion?.unsubscribe();
    const numero = ++this.numero,
      revision = this.revision,
      inicio = performance.now();
    this.ultimaConsulta = inicio;
    this.cargando.set(true);
    this.error.set(null);
    this.errorIndicadores.set(null);
    const filters = { ...this.aplicada, page: this.pagina(), page_size: this.tamano() };
    const list: Observable<PaginaEspera<RegistroEspera>> =
      this.vista() === 'solicitudes'
        ? this.api.solicitudes(filters)
        : this.vista() === 'ofertas'
          ? this.api.ofertas(filters)
          : this.api.reasignaciones(filters);
    const periodo = {
      ...this.aplicada,
      ...(this.aplicada.fecha
        ? { fecha_desde: this.aplicada.fecha, fecha_hasta: this.aplicada.fecha }
        : {}),
    };
    this.peticion = forkJoin({
      lista: list.pipe(
        map((data) => ({ data, error: null })),
        catchError((e: unknown) => of({ data: null, error: interpretarError(e) })),
      ),
      indicadores: this.api.indicadores(periodo).pipe(
        map((data) => ({ data, error: null })),
        catchError((e: unknown) => of({ data: null, error: interpretarError(e) })),
      ),
    }).subscribe(({ lista, indicadores }) => {
      if (!this.vigente(revision, numero)) return;
      this.cargando.set(false);
      const errores = [lista.error, indicadores.error];
      const fallo =
        errores.find((e) => e?.status === 401) ?? errores.find((e) => e?.status === 403);
      if (fallo?.status === 401) {
        this.sesionExpirada();
        return;
      }
      if (fallo?.status === 403) {
        this.limpiar();
        this.denegado.set(true);
        this.error.set(fallo.mensaje);
        return;
      }
      this.indicadores.set(indicadores.data);
      this.errorIndicadores.set(indicadores.error?.mensaje ?? null);
      this.resultado.set(lista.data);
      this.error.set(lista.error?.mensaje ?? null);
      if (lista.data) {
        if (this.pagina() > Math.max(1, lista.data.total_pages)) {
          this.pagina.set(Math.max(1, lista.data.total_pages));
          this.actualizar();
          return;
        }
        const fin = performance.now();
        this.baseServidor =
          Date.parse(lista.data.servidor_ahora) + Math.min((fin - inicio) / 2, 5000);
        this.baseReloj = fin;
        this.servidor.set(this.baseServidor);
        this.ultimaActualizacion.set(lista.data.servidor_ahora);
        if (this.detalle())
          this.detalle.set(lista.data.items.find((r) => r.id === this.detalle()?.id) ?? null);
      }
    });
  }
  private tick(): void {
    if (this.destruido) return;
    this.auth.sincronizarSesion();
    if (!this.auth.tenantCode()) {
      this.sesionExpirada();
      return;
    }
    if (!this.vigente(this.revision)) return;
    this.servidor.set(this.baseServidor + performance.now() - this.baseReloj);
    if (this.doc.hidden) return;
    const vencida = this.ofertas().some((o) => {
      const key = `${o.id}:${o.fecha_expiracion}`;
      if (o.estado === 'PENDIENTE' && this.restante(o) === 0 && !this.vencimientos.has(key)) {
        this.vencimientos.add(key);
        return true;
      }
      return false;
    });
    if (vencida || performance.now() - this.ultimaConsulta >= 30000) this.actualizar(true);
  }
  restante(oferta: OfertaEspera): number {
    return segundosRestantes(oferta.fecha_expiracion, this.servidor());
  }
  contador(oferta: OfertaEspera): string {
    const seconds = this.restante(oferta);
    return seconds === 0
      ? 'Plazo cumplido · por actualizar'
      : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }
  nombreMedico(id: number): string {
    const row = this.oftalmologos().find((o) => o.id === id);
    return row ? `${row.nombres} ${row.apellidos}` : `Oftalmólogo #${id}`;
  }
  abrir(row: RegistroEspera, cancelar = false): void {
    if (
      !this.vigente(this.revision) ||
      this.guardando() ||
      (cancelar && (!esSolicitud(row) || row.estado !== 'ACTIVA' || !this.acceso.escritura()))
    )
      return;
    this.modo.set(cancelar ? 'cancelar' : 'detalle');
    this.detalle.set(row);
    this.errorOperacion.set(null);
  }
  cerrarDetalle(): void {
    if (!this.guardando()) this.detalle.set(null);
  }
  confirmarCancelacion(): void {
    const row = this.detalle(),
      revision = this.revision;
    if (
      !row ||
      !esSolicitud(row) ||
      row.estado !== 'ACTIVA' ||
      this.modo() !== 'cancelar' ||
      !this.vigente(revision) ||
      !this.acceso.escritura() ||
      this.guardando()
    )
      return;
    this.guardando.set(true);
    this.errorOperacion.set(null);
    this.aviso.set(null);
    this.escritura = this.api.cancelar(row.id).subscribe({
      next: () => {
        if (!this.vigente(revision)) return;
        this.guardando.set(false);
        this.detalle.set(null);
        this.aviso.set(`Solicitud #${row.id} cancelada correctamente.`);
        this.actualizar();
      },
      error: (e: unknown) => {
        if (!this.vigente(revision)) return;
        this.guardando.set(false);
        const fallo = interpretarError(e);
        if (fallo.status === 401) {
          this.sesionExpirada();
          return;
        }
        if (fallo.status === 403) {
          this.limpiar();
          this.denegado.set(true);
          this.error.set(fallo.mensaje);
          return;
        }
        this.detalle.set(null);
        this.aviso.set(
          fallo.status === 0
            ? 'No se confirmó el resultado de la cancelación. Revisa el estado actualizado antes de intentarlo de nuevo.'
            : fallo.mensaje,
        );
        this.actualizar();
      },
    });
  }
  reintentarPermisos(): void {
    this.denegado.set(false);
    this.error.set(null);
    this.menu.reintentar();
  }
  private sesionExpirada(): void {
    this.limpiar();
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
  cerrarSesion(): void {
    this.sesionExpirada();
  }
}
