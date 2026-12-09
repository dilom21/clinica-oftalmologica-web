import { AgendaService } from '../../../agenda-citas/casos-uso/cu09-consultar-agenda-disponibilidad/services/agenda.service';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription, forkJoin, timeout } from 'rxjs';
import { Sidebar } from '../../../../core/layouts/sidebar/sidebar';
import { AuthService } from '../../../autenticacion-seguridad/Auth/services/auth.service';
import { HistorialClinicoService } from '../../casos-uso/cu13-consultar-historial-clinico/services/historial-clinico.service';
import { HistorialClinicoRespuesta } from '../../casos-uso/cu13-consultar-historial-clinico/models/historial-clinico.models';
import { ConsultaClinicaService } from '../../casos-uso/cu15-registrar-consulta-clinica/services/consulta-clinica.service';
import { ConsultaClinicaRespuesta } from '../../casos-uso/cu15-registrar-consulta-clinica/models/consulta-clinica.models';
import { MedicionesAcceso } from '../services/mediciones-acceso.service';
import { MedicionesService } from '../services/mediciones.service';
import {
  Entrada,
  Evolucion,
  Filtros,
  Lote,
  Medicion,
  Pagina,
  Correccion,
  valor,
} from '../models/mediciones.models';
import { FormularioMediciones, metodos } from '../components/formulario-mediciones';
import { GraficoEvolucion } from '../components/grafico-evolucion';
@Component({
  selector: 'app-mediciones',
  standalone: true,
  imports: [Sidebar, FormsModule, DatePipe, RouterLink, FormularioMediciones, GraficoEvolucion],
  templateUrl: './mediciones.html',
  styleUrl: './mediciones.css',
})
export class Mediciones {
  readonly sidebarAbierto = signal(false);
  readonly acceso = inject(MedicionesAcceso);
  readonly auth = inject(AuthService);
  private api = inject(MedicionesService);
  private agenda = inject(AgendaService);
  readonly profesionalId = signal<number | null>(null);
  private historiales = inject(HistorialClinicoService);
  private consultas = inject(ConsultaClinicaService);
  private route = inject(ActivatedRoute);
  readonly contexto = signal<HistorialClinicoRespuesta | null>(null);
  readonly consulta = signal<ConsultaClinicaRespuesta | null>(null);
  readonly listado = signal<Pagina<Medicion> | null>(null);
  readonly grafica = signal<Evolucion | null>(null);
  readonly versiones = signal<Pagina<Medicion> | null>(null);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly ocupado = signal(false);
  readonly cargando = signal(false);
  readonly seleccion = signal<Medicion | null>(null);
  readonly dialogo = signal<'registro' | 'correccion' | 'visibilidad' | 'versiones' | null>(null);
  readonly borrador = signal<Entrada[]>([]);
  readonly correccion = signal<Entrada | null>(null);
  private pendientes: Subscription[] = [];
  private generacion = 0;
  private revision = this.auth.revisionSesion();
  private operacion: {
    key: string;
    body: Lote | Correccion;
    id: number;
    tipo: 'registro' | 'correccion';
  } | null = null;
  pacienteId = 0;
  consultaId = 0;
  vista: 'consulta' | 'historial' | 'evolucion' = 'consulta';
  fecha = new Date().toISOString().slice(0, 16);
  motivo = '';
  publicar = false;
  paginaVersion = 1;
  filtros: Filtros = { page: 1, page_size: 20 };
  tipoGrafico = 'AGUDEZA_VISUAL';
  metodos = Object.values(metodos)
    .flat()
    .filter((v, i, a) => a.indexOf(v) === i);
  valor = valor;
  constructor() {
    const destroy = inject(DestroyRef);
    effect(() => {
      if (this.auth.revisionSesion() !== this.revision) {
        this.limpiar();
        this.revision = this.auth.revisionSesion();
      }
    });
    const ruta = this.route.paramMap.subscribe((params) => {
      this.limpiar();
      this.pacienteId = Number(params.get('paciente'));
      this.consultaId = Number(params.get('consulta') ?? 0);
      this.vista = this.route.snapshot.data['evolucion']
        ? 'evolucion'
        : this.consultaId
          ? 'consulta'
          : 'historial';
      if (!Number.isSafeInteger(this.pacienteId) || this.pacienteId < 1) {
        this.error.set('Abra mediciones desde el historial de un paciente.');
        return;
      }
      this.cargando.set(true);
      this.recibir(
        forkJoin({
          historial: this.historiales.obtenerHistorialClinico(this.pacienteId),
          consultas: this.consultas.listarConsultas({ paciente_id: this.pacienteId }),
          profesionales: this.agenda.listarOftalmologos(),
        }),
        (data) => {
          this.profesionalId.set(data.profesionales.length === 1 ? data.profesionales[0].id : null);
          this.contexto.set(data.historial);
          const consulta = data.consultas.find((c) => c.id === this.consultaId) ?? null;
          if (this.consultaId && !consulta) {
            this.error.set('Consulta no disponible para este paciente');
            return;
          }
          this.consulta.set(consulta);
          this.cargar();
        },
      );
    });
    destroy.onDestroy(() => {
      ruta.unsubscribe();
      this.limpiar();
    });
  }
  limpiar() {
    this.generacion++;
    this.pendientes.forEach((s) => s.unsubscribe());
    this.pendientes = [];
    this.profesionalId.set(null);
    this.contexto.set(null);
    this.consulta.set(null);
    this.listado.set(null);
    this.grafica.set(null);
    this.versiones.set(null);
    this.seleccion.set(null);
    this.dialogo.set(null);
    this.borrador.set([]);
    this.correccion.set(null);
    this.operacion = null;
    this.ocupado.set(false);
    this.cargando.set(false);
    this.motivo = '';
    this.error.set('');
    this.mensaje.set('');
  }
  private recibir<T>(obs: import('rxjs').Observable<T>, next: (v: T) => void) {
    const gen = this.generacion,
      revision = this.auth.revisionSesion();
    this.pendientes.push(
      obs.pipe(timeout(20000)).subscribe({
        next: (v) => {
          if (gen === this.generacion && this.auth.esSesionActual(revision)) {
            this.cargando.set(false);
            next(v);
          }
        },
        error: (e) => {
          if (gen === this.generacion && this.auth.esSesionActual(revision)) {
            this.cargando.set(false);
            this.ocupado.set(false);
            this.error.set(this.errorHttp(e));
          }
        },
      }),
    );
  }
  errorHttp(e: { status?: number; error?: { detail?: unknown } }) {
    const mensajes: Record<number, string> = {
      401: 'Sesión expirada. Inicie sesión nuevamente.',
      403: 'Acceso denegado. Se requiere permiso y perfil profesional.',
      404: 'Registro o contexto asistencial no disponible.',
      409: 'Conflicto o duplicado. Recargue y revise la versión actual.',
      422: 'Revise los datos y la precisión de las mediciones.',
      503: 'La clínica no está disponible.',
    };
    return (
      mensajes[e.status ?? 0] ??
      'No se pudo confirmar la operación. Reintente con la misma solicitud.'
    );
  }
  cargar() {
    this.error.set('');
    this.cargando.set(true);
    if (this.vista === 'evolucion') {
      this.grafica.set(null);
      const { page, page_size, incluir_versiones, ...f } = this.filtros;
      this.recibir(
        this.api.evolucion(this.pacienteId, { ...f, tipo: this.tipoGrafico as Filtros['tipo'] }),
        (v) => this.grafica.set(v),
      );
    } else if (this.acceso.lectura())
      this.recibir(
        this.vista === 'consulta'
          ? this.api.consulta(this.consultaId, this.filtros)
          : this.api.historial(this.pacienteId, this.filtros),
        (v) => this.listado.set(v),
      );
    else {
      this.cargando.set(false);
      this.error.set('Permiso de lectura requerido.');
    }
  }
  filtrar() {
    this.filtros.page = 1;
    this.cargar();
  }
  cambiarPagina(delta: number) {
    this.filtros.page = (this.filtros.page ?? 1) + delta;
    this.cargar();
  }
  puedeEscribir(m?: Medicion) {
    const c = this.consulta();
    return (
      this.acceso.escritura() &&
      !!c?.estado &&
      c.oftalmologo.id === this.profesionalId() &&
      (!m || (m.consulta_clinica_id === c.id && m.estado === 'VIGENTE'))
    );
  }
  retirar(index: number) {
    this.borrador.update((a) => a.filter((_, i) => i !== index));
  }
  agregar(e: Entrada) {
    this.borrador.update((a) => [...a, e]);
  }
  abrirRegistro() {
    this.dialogo.set('registro');
  }
  prepararRegistro() {
    if (!this.borrador().length || !this.fecha) {
      this.error.set('Seleccione al menos una medición y una fecha');
      return;
    }
    this.dialogo.set('registro');
  }
  guardar() {
    if (this.ocupado()) return;
    if (!this.operacion) {
      if (this.dialogo() === 'registro') {
        if (!this.borrador().length || !this.fecha) return;
        this.operacion = {
          key: crypto.randomUUID(),
          body: {
            fecha_medicion: new Date(this.fecha).toISOString(),
            mediciones: structuredClone(this.borrador()),
          },
          id: this.consultaId,
          tipo: 'registro',
        };
      } else {
        const m = this.seleccion();
        if (!m || !this.correccion() || !this.motivo.trim()) return;
        this.operacion = {
          key: crypto.randomUUID(),
          body: {
            nueva_medicion: structuredClone(this.correccion()!),
            motivo: this.motivo.trim(),
            revision_esperada: m.revision,
          },
          id: m.id,
          tipo: 'correccion',
        };
      }
    }
    const op = this.operacion;
    this.ocupado.set(true);
    this.error.set('');
    const solicitud =
      op.tipo === 'registro'
        ? this.api.registrar(op.id, op.body as Lote, op.key)
        : this.api.corregir(op.id, op.body as Correccion, op.key);
    const gen = this.generacion,
      rev = this.auth.revisionSesion();
    this.pendientes.push(
      solicitud.pipe(timeout(20000)).subscribe({
        next: () => {
          if (gen !== this.generacion || !this.auth.esSesionActual(rev)) return;
          this.ocupado.set(false);
          this.operacion = null;
          this.borrador.set([]);
          this.dialogo.set(null);
          this.mensaje.set('Guardado. La nueva versión permanece privada.');
          this.cargar();
        },
        error: (e) => {
          if (gen !== this.generacion || !this.auth.esSesionActual(rev)) return;
          this.ocupado.set(false);
          this.error.set(this.errorHttp(e));
          if (e.status > 0 && e.status < 500) {
            this.operacion = null;
            if (e.status === 409) this.cargar();
          }
        },
      }),
    );
  }
  get incierta() {
    return this.operacion !== null;
  }
  corregir(m: Medicion) {
    this.seleccion.set(m);
    this.correccion.set(null);
    this.motivo = '';
    this.dialogo.set('correccion');
  }
  verVersiones(m: Medicion) {
    this.seleccion.set(m);
    this.paginaVersion = 1;
    this.dialogo.set('versiones');
    this.cargarVersiones();
  }
  cargarVersiones() {
    const m = this.seleccion();
    if (m)
      this.recibir(this.api.versiones(m.id, { page: this.paginaVersion, page_size: 20 }), (v) =>
        this.versiones.set(v),
      );
  }
  visibilidad(m: Medicion) {
    this.seleccion.set(m);
    this.publicar = !m.visible_paciente;
    this.motivo = '';
    this.dialogo.set('visibilidad');
  }
  confirmarVisibilidad() {
    const m = this.seleccion();
    if (!m || !this.motivo.trim() || this.ocupado()) return;
    this.ocupado.set(true);
    this.recibir(
      this.api.visibilidad(m.id, {
        visible_paciente: this.publicar,
        revision_esperada: m.revision,
        motivo: this.motivo.trim(),
      }),
      () => {
        this.ocupado.set(false);
        this.dialogo.set(null);
        this.mensaje.set(this.publicar ? 'Resultado autorizado.' : 'Autorización revocada.');
        this.cargar();
      },
    );
  }
  cerrar() {
    if (!this.ocupado() && !this.incierta) {
      this.dialogo.set(null);
      this.seleccion.set(null);
      this.versiones.set(null);
    }
  }
}
