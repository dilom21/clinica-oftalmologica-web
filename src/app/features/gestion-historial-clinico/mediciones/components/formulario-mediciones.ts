import { Component, input, output, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Entrada, Medicion, Metodo, Ojo, Tipo, entradaDe } from '../models/mediciones.models';
export const metodos: Record<Tipo, Metodo[]> = {
  AGUDEZA_VISUAL: ['CARTILLA_SNELLEN', 'CARTILLA_LOGMAR', 'CUALITATIVO', 'DESCONOCIDO'],
  PRESION_INTRAOCULAR: ['GOLDMANN', 'AIRE', 'REBOTE', 'APLANACION_OTRA', 'DESCONOCIDO'],
  REFRACCION: ['SUBJETIVA', 'AUTOREFRACCION', 'RETINOSCOPIA', 'DESCONOCIDO'],
};
export function validar(e: Entrada): string | null {
  const decimal = (s: string | null | undefined) =>
    s != null && /^[+-]?\d{1,5}(?:\.\d{1,3})?$/.test(s);
  if (!metodos[e.tipo_medicion].includes(e.metodo)) return 'Método incompatible';
  if (e.tipo_medicion === 'AGUDEZA_VISUAL') {
    if (
      e.unidad === 'SNELLEN' &&
      !/^[1-9]\d{0,7}\/[1-9]\d{0,7}$/.test(e.valor_original.snellen ?? '')
    )
      return 'Indique una fracción Snellen positiva';
    if (e.unidad === 'CUALITATIVO' && !e.valor_original.cualitativo)
      return 'Seleccione el resultado cualitativo';
    if (e.distancia_cm && !/^\d{1,6}(?:\.\d{1,2})?$/.test(e.distancia_cm))
      return 'Distancia inválida';
  } else if (e.tipo_medicion === 'PRESION_INTRAOCULAR') {
    if (!decimal(e.valor_numerico) || Number(e.valor_numerico) <= 0)
      return 'Indique presión positiva con hasta tres decimales';
  } else {
    if (e.esfera == null && e.cilindro == null) return 'Indique esfera o cilindro';
    if ((e.esfera != null && !decimal(e.esfera)) || (e.cilindro != null && !decimal(e.cilindro)))
      return 'Graduación inválida, máximo tres decimales';
    if (e.cilindro != null && Number(e.cilindro) !== 0) {
      if (!Number.isInteger(e.eje) || !e.eje || e.eje > 180)
        return 'El cilindro requiere eje de 1 a 180';
      if (e.convencion_cilindro !== (Number(e.cilindro) < 0 ? 'NEGATIVO' : 'POSITIVO'))
        return 'Convención incompatible con el signo del cilindro';
    } else if (e.eje != null) return 'El eje requiere cilindro distinto de cero';
  }
  return null;
}
@Component({
  selector: 'app-formulario-mediciones',
  standalone: true,
  imports: [FormsModule],
  template: ` <form (ngSubmit)="agregar()">
    <fieldset [disabled]="bloqueado()">
      <legend>{{ original() ? 'Valores de la corrección' : 'Añadir medición al lote' }}</legend>
      <div class="campos">
        <label
          >Tipo<select [(ngModel)]="tipo" name="tipo" (ngModelChange)="reiniciar()">
            @for (t of tipos; track t) {
              <option [value]="t">{{ t }}</option>
            }
          </select></label
        >
        <label
          >Ojo<select [(ngModel)]="ojo" name="ojo">
            <option>OD</option>
            <option>OI</option>
          </select></label
        >
        <label
          >Método<select [(ngModel)]="metodo" name="metodo">
            @for (m of metodos[tipo]; track m) {
              <option [value]="m">{{ m }}</option>
            }
          </select></label
        >
        @if (tipo === 'AGUDEZA_VISUAL') {
          <label
            >Formato<select
              [(ngModel)]="cualitativo"
              name="cualitativo"
              (ngModelChange)="cambiarFormato()"
            >
              <option [ngValue]="false">Snellen</option>
              <option [ngValue]="true">Cualitativo</option>
            </select></label
          >
          @if (cualitativo) {
            <label
              >Resultado<select [(ngModel)]="cual" name="resultado">
                @for (c of cualitativos; track c) {
                  <option [value]="c">{{ c }}</option>
                }
              </select></label
            >
          } @else {
            <label
              >Fracción Snellen<input [(ngModel)]="snellen" name="snellen" placeholder="20/40"
            /></label>
          }
          <label
            >Condición<select [(ngModel)]="condicion" name="condicion">
              <option>SIN_CORRECCION</option>
              <option>CON_CORRECCION</option>
            </select></label
          >
          <label
            >Distancia (cm)<input [(ngModel)]="distancia" name="distancia" inputmode="decimal"
          /></label>
        } @else if (tipo === 'PRESION_INTRAOCULAR') {
          <label
            >Presión (mmHg)<input [(ngModel)]="pio" name="presion" inputmode="decimal"
          /></label>
        } @else {
          <label>Esfera (D)<input [(ngModel)]="esfera" name="esfera" inputmode="decimal" /></label>
          <label
            >Cilindro (D)<input
              [(ngModel)]="cilindro"
              name="cilindro"
              inputmode="decimal"
              (ngModelChange)="ajustarEje()"
          /></label>
          <label
            >Eje (grados)<input
              [(ngModel)]="eje"
              name="eje"
              inputmode="numeric"
              [disabled]="!cilindro || +cilindro === 0"
          /></label>
          <label
            >Convención<select [(ngModel)]="convencion" name="convencion">
              <option>NEGATIVO</option>
              <option>POSITIVO</option>
            </select></label
          >
          <small>El eje se registra únicamente con cilindro distinto de cero.</small>
        }
        <label
          >Observaciones profesionales privadas<textarea
            [(ngModel)]="privadas"
            name="privadas"
            maxlength="4000"
          ></textarea>
        </label>
        <label
          >Observaciones destinadas al paciente<textarea
            [(ngModel)]="publicables"
            name="publicables"
            maxlength="4000"
          ></textarea>
        </label>
      </div>
      @if (error) {
        <p role="alert">{{ error }}</p>
      }
      <button type="submit">{{ original() ? 'Revisar corrección' : 'Añadir al lote' }}</button>
    </fieldset>
  </form>`,
  styles: [
    `
      .campos {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
        gap: 1rem;
      }
      label {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
      }
      input,
      select,
      textarea {
        padding: 0.65rem;
        border: 1px solid var(--color-border, #ccd);
        border-radius: 8px;
        max-width: 100%;
        box-sizing: border-box;
      }
      fieldset {
        border: 1px solid #dce5ee;
        border-radius: 12px;
        padding: 1rem;
      }
      button {
        margin-top: 1rem;
        padding: 0.65rem;
      }
      small {
        align-self: center;
      }
    `,
  ],
})
export class FormularioMediciones implements OnInit {
  readonly original = input<Medicion | null>(null);
  readonly bloqueado = input(false);
  readonly listo = output<Entrada>();
  tipos: Tipo[] = ['AGUDEZA_VISUAL', 'PRESION_INTRAOCULAR', 'REFRACCION'];
  metodos = metodos;
  tipo: Tipo = 'AGUDEZA_VISUAL';
  ojo: Ojo = 'OD';
  metodo: Metodo = 'CARTILLA_SNELLEN';
  cualitativo = false;
  cualitativos = [
    'CONTAR_DEDOS',
    'MOVIMIENTO_MANOS',
    'PERCEPCION_LUMINOSA',
    'SIN_PERCEPCION_LUMINOSA',
  ];
  cual = 'CONTAR_DEDOS';
  snellen = '';
  condicion: 'SIN_CORRECCION' | 'CON_CORRECCION' = 'SIN_CORRECCION';
  distancia = '';
  pio = '';
  esfera = '';
  cilindro = '';
  eje = '';
  convencion: 'POSITIVO' | 'NEGATIVO' = 'NEGATIVO';
  privadas = '';
  publicables = '';
  error = '';
  ngOnInit() {
    const m = this.original();
    if (!m) return;
    this.tipo = m.tipo_medicion;
    this.ojo = m.ojo;
    this.metodo = m.metodo;
    this.cualitativo = m.unidad === 'CUALITATIVO';
    this.cual = m.valor_original.cualitativo ?? this.cual;
    this.snellen = m.valor_original.snellen ?? '';
    this.condicion =
      m.condicion_medicion === 'CON_CORRECCION' ? 'CON_CORRECCION' : 'SIN_CORRECCION';
    this.distancia = m.distancia_cm ?? '';
    this.pio = m.valor_original.valor ?? '';
    this.esfera = m.esfera ?? '';
    this.cilindro = m.cilindro ?? '';
    this.eje = m.eje?.toString() ?? '';
    this.convencion = m.convencion_cilindro ?? 'NEGATIVO';
    this.privadas = m.observaciones_profesionales ?? '';
    this.publicables = m.observaciones_paciente ?? '';
  }
  reiniciar() {
    this.metodo = metodos[this.tipo][0];
    this.error = '';
    this.cualitativo = false;
  }
  cambiarFormato() {
    this.metodo = this.cualitativo ? 'CUALITATIVO' : 'CARTILLA_SNELLEN';
  }
  ajustarEje() {
    if (!this.cilindro || Number(this.cilindro) === 0) this.eje = '';
  }
  agregar() {
    let e: Entrada = {
      tipo_medicion: this.tipo,
      ojo: this.ojo,
      unidad: 'D',
      metodo: this.metodo,
      condicion_medicion: 'NO_APLICA',
      valor_original: {},
      observaciones_profesionales: this.privadas.trim() || null,
      observaciones_paciente: this.publicables.trim() || null,
    };
    if (this.tipo === 'AGUDEZA_VISUAL') {
      e = {
        ...e,
        unidad: this.cualitativo ? 'CUALITATIVO' : 'SNELLEN',
        condicion_medicion: this.condicion,
        distancia_cm: this.distancia || null,
        valor_original: this.cualitativo ? { cualitativo: this.cual } : { snellen: this.snellen },
      };
    } else if (this.tipo === 'PRESION_INTRAOCULAR') {
      e = { ...e, unidad: 'mmHg', valor_numerico: this.pio, valor_original: { valor: this.pio } };
    } else {
      e = {
        ...e,
        esfera: this.esfera || null,
        cilindro: this.cilindro || null,
        eje: this.eje ? Number(this.eje) : null,
        convencion_cilindro: this.convencion,
        valor_original: {
          ...(this.esfera !== '' ? { esfera: this.esfera } : {}),
          ...(this.cilindro !== '' ? { cilindro: this.cilindro } : {}),
          ...(this.eje !== '' ? { eje: this.eje } : {}),
        },
      };
    }
    this.error = validar(e) ?? '';
    if (!this.error) this.listo.emit(e);
  }
}
