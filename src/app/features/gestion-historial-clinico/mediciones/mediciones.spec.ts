import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { MedicionesService } from './services/mediciones.service';
import { validar, FormularioMediciones } from './components/formulario-mediciones';
import { GraficoEvolucion } from './components/grafico-evolucion';
import { Entrada, Serie } from './models/mediciones.models';
const pio: Entrada = {
  tipo_medicion: 'PRESION_INTRAOCULAR',
  ojo: 'OD',
  metodo: 'GOLDMANN',
  condicion_medicion: 'NO_APLICA',
  unidad: 'mmHg',
  valor_original: { valor: '15.5' },
  valor_numerico: '15.5',
};
describe('Mediciones HTTP', () => {
  let api: MedicionesService, http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(MedicionesService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('consume siete operaciones profesionales con clave y filtros del servidor', () => {
    api
      .registrar(1, { fecha_medicion: '2026-12-09T10:00:00Z', mediciones: [pio] }, 'misma-clave')
      .subscribe();
    let r = http.expectOne((r) => r.url.endsWith('/consultas/1/mediciones'));
    expect(r.request.headers.get('Idempotency-Key')).toBe('misma-clave');
    r.flush({});
    api
      .corregir(2, { nueva_medicion: pio, motivo: 'Prueba', revision_esperada: 1 }, 'corregir')
      .subscribe();
    r = http.expectOne((r) => r.url.endsWith('/mediciones/2/correcciones'));
    expect(r.request.body.revision_esperada).toBe(1);
    r.flush({});
    api
      .visibilidad(2, { visible_paciente: false, motivo: 'Revocar', revision_esperada: 2 })
      .subscribe();
    r = http.expectOne((r) => r.url.endsWith('/mediciones/2/visibilidad'));
    expect(r.request.method).toBe('PATCH');
    r.flush({});
    api.consulta(1, { page: 2, page_size: 20 }).subscribe();
    r = http.expectOne((r) => r.url.endsWith('/consultas/1/mediciones'));
    expect(r.request.params.get('page')).toBe('2');
    r.flush({});
    api.historial(101, { ojo: 'OI' }).subscribe();
    r = http.expectOne((r) => r.url.endsWith('/pacientes/101/mediciones'));
    expect(r.request.params.get('ojo')).toBe('OI');
    r.flush({});
    api.evolucion(101, { tipo: 'EJE' }).subscribe();
    r = http.expectOne((r) => r.url.endsWith('/pacientes/101/evolucion-visual'));
    expect(r.request.params.get('tipo')).toBe('EJE');
    r.flush({});
    api.versiones(2, { page: 2 }).subscribe();
    http.expectOne((r) => r.url.endsWith('/mediciones/2/versiones')).flush({});
  });
});
describe('Captura clínica', () => {
  for (const v of ['NaN', 'Infinity', '0', '-1', '15.1234'])
    it('rechaza presión ' + v, () => expect(validar({ ...pio, valor_numerico: v })).toBeTruthy());
  it('conserva la precisión original', () =>
    expect(validar({ ...pio, valor_numerico: '15.125' })).toBeNull());
  it('permite esfera cero y cilindro ausente', () =>
    expect(
      validar({
        tipo_medicion: 'REFRACCION',
        ojo: 'OI',
        metodo: 'SUBJETIVA',
        condicion_medicion: 'NO_APLICA',
        unidad: 'D',
        valor_original: { esfera: '0' },
        esfera: '0',
      }),
    ).toBeNull());
  it('rechaza eje con cilindro cero', () =>
    expect(
      validar({
        tipo_medicion: 'REFRACCION',
        ojo: 'OI',
        metodo: 'SUBJETIVA',
        condicion_medicion: 'NO_APLICA',
        unidad: 'D',
        valor_original: {},
        cilindro: '0',
        eje: 90,
      }),
    ).toBeTruthy());
  it('muestra resultado cualitativo sin fracción', async () => {
    const f = TestBed.createComponent(FormularioMediciones);
    f.componentInstance.cualitativo = true;
    f.componentInstance.metodo = 'CUALITATIVO';
    const emit = vi.spyOn(f.componentInstance.listo, 'emit');
    f.componentInstance.agregar();
    expect(emit).toHaveBeenCalledWith(
      expect.objectContaining({
        unidad: 'CUALITATIVO',
        valor_original: { cualitativo: 'CONTAR_DEDOS' },
      }),
    );
  });
});
describe('Gráfico', () => {
  it('usa la distancia temporal y escala válida con negativos e iguales', () => {
    const c = TestBed.createComponent(GraficoEvolucion).componentInstance;
    const serie = {
      puntos: [
        { fecha: '2026-12-01', valor_grafica: '-1' },
        { fecha: '2026-12-11', valor_grafica: '-1' },
      ],
    } as Serie;
    expect(c.limites(serie)).toEqual([-2, 0]);
    expect(c.x(serie, serie.puntos[0])).toBe(70);
    expect(c.x(serie, serie.puntos[1])).toBe(600);
    expect(c.y(serie, serie.puntos[0])).toBe(110);
  });
});

// Reintentos y aislamiento de estado se ejercitan con el componente real.
import { signal } from '@angular/core';
import { of, Subject } from 'rxjs';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Mediciones } from './pages/mediciones';
import { MedicionesAcceso } from './services/mediciones-acceso.service';
import { AuthService } from '../../autenticacion-seguridad/Auth/services/auth.service';
import { AgendaService } from '../../agenda-citas/casos-uso/cu09-consultar-agenda-disponibilidad/services/agenda.service';
import { HistorialClinicoService } from '../casos-uso/cu13-consultar-historial-clinico/services/historial-clinico.service';
import { ConsultaClinicaService } from '../casos-uso/cu15-registrar-consulta-clinica/services/consulta-clinica.service';
describe('Operación incierta y sesión', () => {
  let calls: Subject<unknown>[],
    api: { registrar: ReturnType<typeof vi.fn>; consulta: ReturnType<typeof vi.fn> },
    revision: ReturnType<typeof signal<number>>;
  beforeEach(() => {
    calls = [];
    revision = signal(0);
    api = {
      registrar: vi.fn(() => {
        const s = new Subject<unknown>();
        calls.push(s);
        return s;
      }),
      consulta: vi.fn(() => of({ items: [], total: 0, page: 1, page_size: 20 })),
    };
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { revisionSesion: revision, esSesionActual: (r: number) => r === revision() },
        },
        {
          provide: MedicionesAcceso,
          useValue: { lectura: () => true, escritura: () => true, evolucion: () => true },
        },
        { provide: MedicionesService, useValue: api },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ paciente: '101', consulta: '1' })),
            snapshot: { data: {} },
          },
        },
        {
          provide: HistorialClinicoService,
          useValue: {
            obtenerHistorialClinico: () => of({ paciente: { id: 101 }, historial: { id: 1 } }),
          },
        },
        {
          provide: ConsultaClinicaService,
          useValue: {
            listarConsultas: () =>
              of([{ id: 1, es_consulta_propia: true, estado: true, oftalmologo: { id: 1 } }]),
          },
        },
        { provide: AgendaService, useValue: { listarOftalmologos: () => of([{ id: 1 }]) } },
      ],
    }).overrideComponent(Mediciones, { set: { template: '' } });
  });
  it('retiene clave y contenido tras fallo de red y evita doble envío', () => {
    const c = TestBed.createComponent(Mediciones).componentInstance;
    c.agregar(pio);
    c.prepararRegistro();
    c.guardar();
    c.guardar();
    expect(api.registrar).toHaveBeenCalledTimes(1);
    const args = api.registrar.mock.calls[0];
    calls[0].error({ status: 0 });
    expect(c.incierta).toBe(true);
    c.guardar();
    expect(api.registrar.mock.calls[1]).toEqual(args);
  });
  it('descarta la respuesta al cambiar sesión y limpia datos sensibles', () => {
    const c = TestBed.createComponent(Mediciones).componentInstance;
    c.agregar(pio);
    c.prepararRegistro();
    c.guardar();
    revision.set(1);
    TestBed.tick();
    calls[0].next({});
    expect(c.borrador()).toEqual([]);
    expect(c.contexto()).toBeNull();
    expect(c.dialogo()).toBeNull();
  });
  it('habilita la consulta propia sin consultar agenda', () => {
    const c = TestBed.createComponent(Mediciones).componentInstance;
    expect(c.puedeEscribir()).toBe(true);
    expect(c.consulta()?.es_consulta_propia).toBe(true);
  });
  it('oculta escrituras de una consulta ajena', () => {
    const c = TestBed.createComponent(Mediciones).componentInstance;
    c.consulta.set({
      ...c.consulta()!,
      es_consulta_propia: false,
      oftalmologo: {
        id: 2,
        matricula: 'x',
        nombres: 'Otro',
        apellidos: 'Médico',
        especialidad: null,
      },
    });
    expect(c.puedeEscribir()).toBe(false);
  });
});
