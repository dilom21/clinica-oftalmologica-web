export type EstadoTurnoDigital =
  | 'PENDIENTE_CHECKIN'
  | 'EN_ESPERA'
  | 'LLAMADO'
  | 'EN_ATENCION'
  | 'ATENDIDO'
  | 'CANCELADO';

export interface CheckInRequest {
  qr_payload: string;
}

export interface CheckInResponse {
  id: number;
  cita_id: number;
  oftalmologo_id: number;
  numero: number;
  estado: EstadoTurnoDigital;
  fecha: string;
  llegada_at: string;
  pacientes_delante: number;
  paciente_nombre: string;
}

export interface TurnoFila {
  id: number;
  cita_id: number;
  numero: number | null;
  estado: EstadoTurnoDigital;
  fecha: string;
  hora_cita: string;
  oftalmologo_id: number;
  oftalmologo_nombre: string;
  paciente_nombre: string;
  llegada_at: string | null;
  llamado_at: string | null;
  inicio_at: string | null;
}

export interface LlamarSiguienteRequest {
  fecha: string;
  oftalmologo_id: number;
}

export interface LlamarSiguienteResponse {
  turno: TurnoFila | null;
}

export interface PantallaTurno {
  fecha: string;
  oftalmologo_id: number;
  oftalmologo_nombre: string;
  numero: number;
  estado: 'LLAMADO' | 'EN_ATENCION';
  llamado_at: string;
}

export interface FiltrosFila {
  fecha: string;
  oftalmologo_id: number;
}

export type EstadoFiltroFila = '' | 'EN_ESPERA' | 'LLAMADO' | 'EN_ATENCION';

export const PERMISOS_TURNOS = {
  consultarFila: 'Consultar fila de atención',
  registrarLlegada: 'Registrar llegada de turno',
  llamarSiguiente: 'Llamar siguiente turno',
  iniciarAtencion: 'Iniciar atención de turno',
  cancelarTurno: 'Cancelar turno digital',
  consultarPantalla: 'Consultar pantalla de sala de espera',
  registrarConsulta: 'Registrar consulta clínica',
} as const;

export const MODULO_TURNOS = 'Turnos Digitales';

export function fechaLocalInput(fecha = new Date()): string {
  const offset = fecha.getTimezoneOffset() * 60_000;
  return new Date(fecha.getTime() - offset).toISOString().slice(0, 10);
}

export function etiquetaEstadoTurno(estado: EstadoTurnoDigital): string {
  switch (estado) {
    case 'EN_ESPERA': return 'En espera';
    case 'LLAMADO': return 'Llamado';
    case 'EN_ATENCION': return 'En atención';
    case 'ATENDIDO': return 'Atendido';
    case 'CANCELADO': return 'Cancelado';
    case 'PENDIENTE_CHECKIN': return 'Pendiente de llegada';
  }
}
