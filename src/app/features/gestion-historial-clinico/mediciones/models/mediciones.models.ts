export type Ojo = 'OD' | 'OI';
export type Tipo = 'AGUDEZA_VISUAL' | 'PRESION_INTRAOCULAR' | 'REFRACCION';
export type TipoEvolucion = Exclude<Tipo, 'REFRACCION'> | 'ESFERA' | 'CILINDRO' | 'EJE';
export type Metodo =
  | 'CARTILLA_SNELLEN'
  | 'CARTILLA_LOGMAR'
  | 'CUALITATIVO'
  | 'GOLDMANN'
  | 'AIRE'
  | 'REBOTE'
  | 'APLANACION_OTRA'
  | 'SUBJETIVA'
  | 'AUTOREFRACCION'
  | 'RETINOSCOPIA'
  | 'DESCONOCIDO';
export type Condicion = 'SIN_CORRECCION' | 'CON_CORRECCION' | 'NO_APLICA';
export type Formato = 'SNELLEN' | 'CUALITATIVO' | 'DECIMAL';
export type Convencion = 'POSITIVO' | 'NEGATIVO';
export type Estado = 'VIGENTE' | 'REEMPLAZADA' | 'ANULADA';
export interface Original {
  snellen?: string | null;
  cualitativo?: string | null;
  descripcion?: string | null;
  valor?: string | null;
  esfera?: string | null;
  cilindro?: string | null;
  eje?: string | null;
}
export interface Entrada {
  tipo_medicion: Tipo;
  ojo: Ojo;
  valor_original: Original;
  unidad: 'SNELLEN' | 'CUALITATIVO' | 'mmHg' | 'D';
  formato?: Formato;
  metodo: Metodo;
  condicion_medicion: Condicion;
  distancia_cm?: string | null;
  valor_numerico?: string | null;
  esfera?: string | null;
  cilindro?: string | null;
  eje?: number | null;
  convencion_cilindro?: Convencion | null;
  observaciones_profesionales?: string | null;
  observaciones_paciente?: string | null;
}
export interface Medicion extends Entrada {
  id: number;
  examen_id: number;
  consulta_clinica_id: number;
  fecha_medicion: string;
  registrado_por: number;
  visible_paciente: boolean;
  autorizado_por: number | null;
  fecha_autorizacion: string | null;
  estado: Estado;
  serie_version_id: string;
  numero_version: number;
  corrige_a_id: number | null;
  motivo_correccion: string | null;
  revision: number;
  fecha_creacion: string;
  fecha_actualizacion: string;
}
export interface Lote {
  fecha_medicion: string;
  mediciones: Entrada[];
}
export interface Correccion {
  nueva_medicion: Entrada;
  motivo: string;
  revision_esperada: number;
}
export interface Visibilidad {
  visible_paciente: boolean;
  motivo: string;
  revision_esperada: number;
}
export interface Operacion {
  operacion_id: string;
  consulta_clinica_id: number;
  examen_id: number;
  mediciones: Medicion[];
}
export interface Pagina<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}
export interface Filtros {
  tipo?: Tipo | TipoEvolucion;
  ojo?: Ojo;
  metodo?: Metodo;
  condicion?: Condicion;
  formato?: Formato;
  distancia_cm?: string;
  convencion?: Convencion;
  desde?: string;
  hasta?: string;
  page?: number;
  page_size?: number;
  incluir_versiones?: boolean;
}
export interface Punto {
  medicion_id: number;
  consulta_clinica_id: number;
  fecha: string;
  valor_original: Original;
  valor_grafica: string;
}
export interface Contexto {
  metodo: Metodo;
  condicion: Condicion;
  formato: Formato;
  distancia_cm: string | null;
  convencion: Convencion | null;
  escala_snellen: number | null;
}
export interface Serie {
  ojo: Ojo;
  tipo: TipoEvolucion;
  unidad_grafica: string;
  contexto: Contexto;
  puntos: Punto[];
  ultimo_id: number;
  anterior_id: number | null;
  ultimo: Punto;
  anterior: Punto | null;
}
export interface Evolucion {
  tipo: TipoEvolucion;
  series: Serie[];
  registros_no_graficables: { medicion: Medicion; motivo: string }[];
  truncado: boolean;
  limite: number;
}
export function valor(m: Pick<Medicion, 'tipo_medicion' | 'valor_original'>): string {
  const o = m.valor_original;
  if (m.tipo_medicion === 'AGUDEZA_VISUAL')
    return o.snellen ?? [o.cualitativo, o.descripcion].filter(Boolean).join(' · ');
  if (m.tipo_medicion === 'REFRACCION')
    return `Esfera ${o.esfera ?? '—'} · Cilindro ${o.cilindro ?? '—'} · Eje ${o.eje ?? '—'}`;
  return o.valor ?? '—';
}
export function entradaDe(m: Medicion): Entrada {
  return {
    tipo_medicion: m.tipo_medicion,
    ojo: m.ojo,
    valor_original: { ...m.valor_original },
    unidad: m.unidad,
    metodo: m.metodo,
    condicion_medicion: m.condicion_medicion,
    formato: m.formato,
    distancia_cm: m.distancia_cm,
    valor_numerico: m.tipo_medicion === 'PRESION_INTRAOCULAR' ? m.valor_numerico : null,
    esfera: m.esfera,
    cilindro: m.cilindro,
    eje: m.eje,
    convencion_cilindro: m.convencion_cilindro,
    observaciones_profesionales: m.observaciones_profesionales,
    observaciones_paciente: m.observaciones_paciente,
  };
}
