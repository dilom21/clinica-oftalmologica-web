import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  CheckInRequest,
  CheckInResponse,
  FiltrosFila,
  LlamarSiguienteRequest,
  LlamarSiguienteResponse,
  PantallaTurno,
  TurnoFila,
} from '../models/turnos-digitales.models';

@Injectable({ providedIn: 'root' })
export class TurnosDigitalesService {
  private readonly turnosUrl = `${environment.apiUrl}/turnos`;

  constructor(private readonly http: HttpClient) {}

  registrarLlegada(request: CheckInRequest): Observable<CheckInResponse> {
    return this.http.post<CheckInResponse>(`${this.turnosUrl}/check-in`, request);
  }

  consultarFila(filtros: FiltrosFila): Observable<TurnoFila[]> {
    const params = new HttpParams()
      .set('fecha', filtros.fecha)
      .set('oftalmologo_id', String(filtros.oftalmologo_id));
    return this.http.get<TurnoFila[]>(`${this.turnosUrl}/fila`, { params });
  }

  llamarSiguiente(request: LlamarSiguienteRequest): Observable<LlamarSiguienteResponse> {
    return this.http.post<LlamarSiguienteResponse>(`${this.turnosUrl}/llamar-siguiente`, request);
  }

  iniciarAtencion(turnoId: number): Observable<TurnoFila> {
    return this.http.request<TurnoFila>('POST', `${this.turnosUrl}/${turnoId}/iniciar`);
  }

  cancelarTurno(turnoId: number): Observable<TurnoFila> {
    return this.http.request<TurnoFila>('POST', `${this.turnosUrl}/${turnoId}/cancelar`);
  }

  consultarPantalla(filtros: FiltrosFila): Observable<PantallaTurno[]> {
    const params = new HttpParams()
      .set('fecha', filtros.fecha)
      .set('oftalmologo_id', String(filtros.oftalmologo_id));
    return this.http.get<PantallaTurno[]>(`${this.turnosUrl}/pantalla`, { params });
  }

  mensajeError(error: unknown, contexto: 'check-in' | 'fila' | 'operacion' | 'pantalla' = 'operacion'): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'Ocurrió un error inesperado. Intenta nuevamente.';
    }

    switch (error.status) {
      case 0:
        return 'No se pudo conectar con el servidor. Revisa la conexión e intenta nuevamente.';
      case 401:
        return 'La sesión venció. Inicia sesión nuevamente para continuar.';
      case 403:
        return 'Tu usuario no tiene permiso para realizar esta operación.';
      case 404:
        return contexto === 'check-in'
          ? 'El código QR no es válido o el turno ya no está disponible.'
          : 'El turno o el recurso solicitado ya no existe.';
      case 409:
        return 'El estado del turno cambió. Actualiza la fila antes de volver a intentarlo.';
      case 410:
        return 'El código QR expiró. Solicita al paciente un código vigente.';
      case 422:
        return contexto === 'check-in'
          ? 'El código tiene un formato inválido. Verifica que sea el QR completo de la cita.'
          : 'La solicitud no es válida. Revisa la fecha y el oftalmólogo seleccionados.';
      default:
        if (contexto === 'pantalla') {
          return 'No se pudo actualizar la sala de espera. Se conserva la última información recibida.';
        }
        return 'No se pudo completar la operación. Intenta nuevamente.';
    }
  }
}
