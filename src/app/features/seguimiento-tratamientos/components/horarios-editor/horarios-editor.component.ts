import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { HorarioEntrada } from '../../models/seguimiento.models';

interface GrupoHorario {
  hora_local: string;
  dias: number[];
}

export interface HorariosEditorChange {
  horarios: HorarioEntrada[];
  valido: boolean;
}

@Component({
  selector: 'app-horarios-editor',
  imports: [CommonModule],
  templateUrl: './horarios-editor.component.html',
  styleUrl: './horarios-editor.component.css',
})
export class HorariosEditorComponent {
  @Input() deshabilitado = false;
  @Input() set horarios(value: HorarioEntrada[] | null | undefined) {
    const porHora = new Map<string, number[]>();
    for (const horario of value ?? []) {
      const dias = porHora.get(horario.hora_local) ?? [];
      dias.push(horario.dia_semana);
      porHora.set(horario.hora_local, dias);
    }
    this.grupos = [...porHora.entries()].map(([hora_local, dias]) => ({
      hora_local: hora_local.slice(0, 5),
      dias: [...new Set(dias)].sort((a, b) => a - b),
    }));
  }
  @Output() readonly cambio = new EventEmitter<HorariosEditorChange>();

  readonly diasSemana = [
    { numero: 1, nombre: 'Lun' },
    { numero: 2, nombre: 'Mar' },
    { numero: 3, nombre: 'Mié' },
    { numero: 4, nombre: 'Jue' },
    { numero: 5, nombre: 'Vie' },
    { numero: 6, nombre: 'Sáb' },
    { numero: 7, nombre: 'Dom' },
  ];

  grupos: GrupoHorario[] = [];

  agregarHorario(): void {
    this.grupos = [...this.grupos, { hora_local: '', dias: [] }];
    this.emitir();
  }

  quitarHorario(indice: number): void {
    this.grupos = this.grupos.filter((_, i) => i !== indice);
    this.emitir();
  }

  actualizarHora(indice: number, event: Event): void {
    const hora = (event.target as HTMLInputElement).value;
    this.grupos = this.grupos.map((grupo, i) => i === indice ? { ...grupo, hora_local: hora } : grupo);
    this.emitir();
  }

  alternarDia(indice: number, dia: number, event: Event): void {
    const marcado = (event.target as HTMLInputElement).checked;
    this.grupos = this.grupos.map((grupo, i) => {
      if (i !== indice) return grupo;
      const dias = marcado
        ? [...new Set([...grupo.dias, dia])]
        : grupo.dias.filter((actual) => actual !== dia);
      return { ...grupo, dias: dias.sort((a, b) => a - b) };
    });
    this.emitir();
  }

  alternarTodos(indice: number, event: Event): void {
    const todos = (event.target as HTMLInputElement).checked;
    this.grupos = this.grupos.map((grupo, i) => i === indice
      ? { ...grupo, dias: todos ? this.diasSemana.map((dia) => dia.numero) : [] }
      : grupo);
    this.emitir();
  }

  tieneTodos(indice: number): boolean {
    return this.grupos[indice]?.dias.length === 7;
  }

  private emitir(): void {
    const horarios = this.grupos.flatMap((grupo) => grupo.hora_local && grupo.dias.length
      ? grupo.dias.map((dia_semana) => ({ dia_semana, hora_local: grupo.hora_local }))
      : []);
    const claves = horarios.map((horario) => `${horario.dia_semana}-${horario.hora_local}`);
    const valido = this.grupos.length > 0 &&
      this.grupos.every((grupo) => /^([01]\d|2[0-3]):[0-5]\d$/.test(grupo.hora_local) && grupo.dias.length > 0) &&
      new Set(claves).size === claves.length;
    this.cambio.emit({ horarios, valido });
  }
}
