/** Contratos de schemas/lista_espera.py. Fechas de agenda locales; instantes ISO. */
export type EstadoSolicitud = 'ACTIVA' | 'CUMPLIDA' | 'CANCELADA' | 'EXPIRADA';
export type EstadoVacante = 'ABIERTA' | 'ASIGNADA' | 'LIBERADA' | 'INVALIDADA';
export type EstadoOferta =
  'PENDIENTE' | 'ACEPTADA' | 'RECHAZADA' | 'EXPIRADA' | 'CANCELADA' | 'INVALIDADA';
export type VistaEspera = 'solicitudes' | 'ofertas' | 'reasignaciones';

export interface SolicitudEspera {
  id: number;
  oftalmologo_id: number;
  paciente_id: number;
  fecha_preferida: string;
  hora_inicio_preferida: string;
  hora_fin_preferida: string;
  motivo: string | null;
  fecha_solicitud: string;
  fecha_expiracion: string;
  fecha_actualizacion: string;
  estado: EstadoSolicitud;
}

export interface OfertaEspera {
  id: number;
  lista_espera_id: number;
  oftalmologo_id: number;
  paciente_id: number;
  vacante_cita_id: number;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  fecha_generacion: string;
  fecha_expiracion: string;
  fecha_respuesta: string | null;
  fecha_cierre: string | null;
  estado: EstadoOferta;
  cita_generada_id: number | null;
}

// El contrato no expone vacantes completas ni nombres del paciente. No se inventan.
export type ReasignacionEspera = OfertaEspera;
export interface PacienteResumen {
  paciente_id: number;
}
export type RegistroEspera = SolicitudEspera | OfertaEspera;
export interface PaginaEspera<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  servidor_ahora: string;
}
export interface IndicadoresEspera {
  solicitudes_activas: number;
  ofertas_pendientes: number;
  ofertas_aceptadas: number;
  ofertas_rechazadas: number;
  ofertas_expiradas: number;
  vacantes_liberadas: number;
  servidor_ahora: string;
}
export interface FiltrosEspera {
  oftalmologo_id?: number;
  fecha?: string;
  fecha_desde?: string;
  fecha_hasta?: string;
  estado?: EstadoSolicitud | EstadoOferta;
  page?: number;
  page_size?: number;
}
export interface SolicitudCancelada {
  solicitud: Omit<SolicitudEspera, 'paciente_id'>;
  servidor_ahora: string;
}
export interface ErrorEspera {
  status: number;
  mensaje: string;
}

export const ESTADOS_SOLICITUD: readonly EstadoSolicitud[] = [
  'ACTIVA',
  'CUMPLIDA',
  'CANCELADA',
  'EXPIRADA',
];
export const ESTADOS_OFERTA: readonly EstadoOferta[] = [
  'PENDIENTE',
  'ACEPTADA',
  'RECHAZADA',
  'EXPIRADA',
  'CANCELADA',
  'INVALIDADA',
];
export const ETIQUETAS: Readonly<Record<EstadoSolicitud | EstadoOferta | EstadoVacante, string>> = {
  ACTIVA: 'Activa',
  CUMPLIDA: 'Cumplida',
  CANCELADA: 'Cancelada',
  EXPIRADA: 'Expirada',
  PENDIENTE: 'Pendiente',
  ACEPTADA: 'Aceptada',
  RECHAZADA: 'Rechazada',
  INVALIDADA: 'Invalidada',
  ABIERTA: 'Abierta',
  ASIGNADA: 'Asignada',
  LIBERADA: 'Liberada',
};
export function esSolicitud(row: RegistroEspera): row is SolicitudEspera {
  return 'fecha_preferida' in row;
}
export function fechaAgenda(value: string): string {
  const [year, month, day] = value.split('-');
  return year && month && day ? `${day}/${month}/${year}` : '—';
}
export function instanteLocal(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  return new Intl.DateTimeFormat('es-BO', {
    timeZone: 'America/La_Paz',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}
export function segundosRestantes(expiracion: string, servidor: number): number {
  const expires = Date.parse(expiracion);
  return Number.isFinite(expires) && Number.isFinite(servidor)
    ? Math.max(0, Math.ceil((expires - servidor) / 1000))
    : 0;
}
export function interpretarError(error: unknown): ErrorEspera {
  const status =
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof error.status === 'number'
      ? error.status
      : 0;
  const mensajes: Record<number, string> = {
    0: 'No se pudo conectar. Comprueba la conexión y vuelve a actualizar.',
    401: 'Tu sesión expiró. Inicia sesión nuevamente.',
    403: 'No tienes permiso para realizar esta operación.',
    404: 'El registro ya no está disponible.',
    409: 'La solicitud cambió de estado. Se actualizará la información antes de continuar.',
    422: 'Revisa las fechas y los filtros seleccionados.',
    503: 'La clínica no está disponible o requiere habilitar lista de espera. Intenta más tarde.',
  };
  return {
    status,
    mensaje: mensajes[status] ?? 'No se pudo completar la operación. Intenta nuevamente.',
  };
}
