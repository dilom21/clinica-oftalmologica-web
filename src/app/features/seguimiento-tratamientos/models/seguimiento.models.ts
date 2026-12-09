export type EstadoSeguimiento = 'ACTIVO' | 'SUSPENDIDO' | 'FINALIZADO';
export type EstadoAplicacion =
  | 'PENDIENTE'
  | 'REALIZADA'
  | 'OMITIDA'
  | 'ANULADA'
  | 'FUTURA'
  | 'VENCIDA_SIN_CONFIRMACION';
export type AgrupacionAdherencia = 'DIA' | 'SEMANA';

export interface Pagina<T> {
  items: T[];
  pagina: number;
  tamano_pagina: number;
  total: number;
}

export interface HorarioEntrada {
  dia_semana: number;
  hora_local: string;
}

export interface DetalleReceta {
  id: number;
  receta_id: number;
  medicamento: string;
  presentacion: string | null;
  dosis: string | null;
  frecuencia: string | null;
  duracion: string | null;
  indicaciones: string | null;
}

export interface RecetaResumen {
  id: number;
  consulta_clinica_id: number;
  fecha_emision: string;
  observaciones: string | null;
  detalle: DetalleReceta;
}

export interface HorarioRespuesta {
  id: number;
  dia_semana: number;
  hora_local: string;
  vigencia_desde: string;
  vigencia_hasta: string;
}

export interface PacienteResumen {
  id: number;
  nombres: string;
  apellidos: string;
}

export interface Seguimiento {
  id: number;
  detalle_receta_id: number;
  estado: EstadoSeguimiento;
  fecha_inicio: string;
  fecha_fin: string;
  zona_horaria: string;
  version: number;
  receta: RecetaResumen;
  horarios: HorarioRespuesta[];
  paciente: PacienteResumen | null;
}

export interface SeguimientoElegible {
  detalle: DetalleReceta;
  receta: RecetaResumen;
  consulta_clinica_id: number;
  paciente: PacienteResumen;
}

export interface SeguimientoCrear {
  detalle_receta_id: number;
  fecha_inicio: string;
  fecha_fin: string;
  horarios: HorarioEntrada[];
  zona_horaria?: string;
}

export interface HorariosActualizar {
  vigencia_desde: string;
  version: number;
  horarios: HorarioEntrada[];
}

export interface Aplicacion {
  id: number;
  seguimiento_id: number;
  horario_id: number;
  fecha_local: string;
  hora_local: string;
  instante_programado: string;
  estado: EstadoAplicacion;
  registrado_por_usuario_id: number | null;
  registrado_en: string | null;
  actualizado_en: string;
  version: number;
}

export interface PaginaAplicaciones {
  items: Aplicacion[];
  fecha_desde: string;
  fecha_hasta: string;
  total: number;
  pagina: number;
  tamano_pagina: number;
}

export interface TotalesAdherencia {
  total_aplicaciones: number;
  realizadas: number;
  omitidas: number;
  pendientes: number;
  vencidas_sin_confirmacion: number;
  anuladas: number;
  futuras: number;
  total_evaluable: number;
  porcentaje: number | null;
}

export interface PuntoSerieAdherencia {
  periodo_desde: string;
  periodo_hasta: string;
  totales: TotalesAdherencia;
}

export interface Adherencia {
  seguimiento_id: number;
  fecha_desde: string;
  fecha_hasta: string;
  zona_horaria: string;
  agrupacion: AgrupacionAdherencia;
  totales: TotalesAdherencia;
  serie: PuntoSerieAdherencia[];
}
