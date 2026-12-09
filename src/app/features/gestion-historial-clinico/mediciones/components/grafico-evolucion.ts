import { Component, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Serie, Punto } from '../models/mediciones.models';
@Component({
  selector: 'app-grafico-evolucion',
  standalone: true,
  imports: [DatePipe],
  template: `
    @for (s of series(); track $index) {
      <article>
        <h3>
          {{ s.ojo }} · {{ s.contexto.metodo }} · {{ s.contexto.condicion }} ·
          {{ s.contexto.formato }}
        </h3>
        <p>
          Distancia {{ s.contexto.distancia_cm ?? '—' }} cm · Convención
          {{ s.contexto.convencion ?? '—' }} · Escala {{ s.contexto.escala_snellen ?? '—' }}
        </p>
        <svg
          viewBox="0 0 640 240"
          role="img"
          [attr.aria-label]="'Evolución ' + s.ojo + ' en ' + s.unidad_grafica"
        >
          <path d="M60 20 V195 H610" fill="none" stroke="currentColor" />
          <text x="60" y="15">{{ s.unidad_grafica }}</text>
          <text x="60" y="232">{{ s.puntos[0].fecha | date: 'dd/MM/yy' }}</text>
          <text x="520" y="232">{{ s.ultimo.fecha | date: 'dd/MM/yy' }}</text>
          <text x="5" y="35">{{ limites(s)[1] }}</text>
          <text x="5" y="190">{{ limites(s)[0] }}</text>
          @for (p of s.puntos; track p.medicion_id) {
            <circle
              [attr.cx]="x(s, p)"
              [attr.cy]="y(s, p)"
              r="6"
              [attr.fill]="s.ojo === 'OD' ? '#176dc4' : '#7955a6'"
              tabindex="0"
              role="button"
              [attr.aria-label]="p.fecha + ' ' + p.valor_grafica + ' ' + s.unidad_grafica"
              (click)="seleccion.set(p)"
              (keydown.enter)="seleccion.set(p)"
              (keydown.space)="seleccion.set(p); $event.preventDefault()"
            >
              <title>
                {{ p.fecha }} · {{ p.valor_grafica }} · consulta {{ p.consulta_clinica_id }}
              </title>
            </circle>
          }
        </svg>
        <p>
          Último {{ s.ultimo.valor_grafica }} {{ s.unidad_grafica }} · Anterior
          {{ s.anterior?.valor_grafica ?? '—' }}
        </p>
        <table>
          <caption>
            Registros
            {{
              s.ojo
            }}
          </caption>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Original</th>
              <th>Valor gráfico</th>
              <th>Consulta</th>
            </tr>
          </thead>
          <tbody>
            @for (p of s.puntos; track p.medicion_id) {
              <tr>
                <td>{{ p.fecha | date: 'short' }}</td>
                <td>
                  {{
                    p.valor_original.snellen ??
                      p.valor_original.valor ??
                      p.valor_original.esfera ??
                      p.valor_original.cilindro
                  }}
                </td>
                <td>{{ p.valor_grafica }} {{ s.unidad_grafica }}</td>
                <td>{{ p.consulta_clinica_id }}</td>
              </tr>
            }
          </tbody>
        </table>
      </article>
    }
    @if (seleccion(); as p) {
      <p role="status">
        Medición {{ p.medicion_id }} · {{ p.fecha | date: 'short' }} · {{ p.valor_grafica }}
      </p>
    }
  `,
  styles: [
    `
      svg {
        width: 100%;
        max-height: 300px;
      }
      article {
        border: 1px solid #dce5ee;
        border-radius: 12px;
        padding: 1rem;
        margin: 1rem 0;
        overflow: auto;
      }
      table {
        width: 100%;
      }
      th,
      td {
        text-align: left;
        padding: 0.6rem;
      }
      circle:focus {
        stroke: #172f50;
        stroke-width: 3;
      }
    `,
  ],
})
export class GraficoEvolucion {
  series = input.required<Serie[]>();
  seleccion = signal<Punto | null>(null);
  limites(s: Serie) {
    const a = s.puntos.map((p) => Number(p.valor_grafica));
    const min = Math.min(...a),
      max = Math.max(...a);
    return min === max ? [min - 1, max + 1] : [min, max];
  }
  x(s: Serie, p: Punto) {
    const t = s.puntos.map((p) => Date.parse(p.fecha)),
      min = Math.min(...t),
      max = Math.max(...t);
    return min === max ? 335 : 70 + (530 * (Date.parse(p.fecha) - min)) / (max - min);
  }
  y(s: Serie, p: Punto) {
    const [min, max] = this.limites(s);
    return 185 - (150 * (Number(p.valor_grafica) - min)) / (max - min);
  }
}
