import { HorariosEditorComponent } from './horarios-editor.component';

function evento(valor: string | boolean): Event {
  return { target: { value: valor, checked: valor } } as unknown as Event;
}

describe('HorariosEditorComponent', () => {
  let component: HorariosEditorComponent;

  beforeEach(() => {
    component = new HorariosEditorComponent();
  });

  it('emite los días y la hora seleccionados como entradas explícitas', () => {
    let ultimo: { horarios: { dia_semana: number; hora_local: string }[]; valido: boolean } | undefined;
    component.cambio.subscribe((cambio) => (ultimo = cambio));

    component.agregarHorario();
    component.actualizarHora(0, evento('08:30'));
    component.alternarDia(0, 1, evento(true));
    component.alternarDia(0, 3, evento(true));

    expect(ultimo).toEqual({
      horarios: [
        { dia_semana: 1, hora_local: '08:30' },
        { dia_semana: 3, hora_local: '08:30' },
      ],
      valido: true,
    });
  });

  it('selecciona los siete días sin generar horarios adicionales', () => {
    let ultimo: { horarios: { dia_semana: number; hora_local: string }[]; valido: boolean } | undefined;
    component.cambio.subscribe((cambio) => (ultimo = cambio));

    component.agregarHorario();
    component.actualizarHora(0, evento('21:15'));
    component.alternarTodos(0, evento(true));

    expect(component.tieneTodos(0)).toBe(true);
    expect(ultimo?.horarios.map((horario) => horario.dia_semana)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(ultimo?.horarios.every((horario) => horario.hora_local === '21:15')).toBe(true);
    expect(ultimo?.valido).toBe(true);
  });

  it('rechaza combinaciones repetidas de día y hora', () => {
    let ultimo: { horarios: { dia_semana: number; hora_local: string }[]; valido: boolean } | undefined;
    component.cambio.subscribe((cambio) => (ultimo = cambio));

    component.agregarHorario();
    component.actualizarHora(0, evento('08:30'));
    component.alternarDia(0, 1, evento(true));
    component.agregarHorario();
    component.actualizarHora(1, evento('08:30'));
    component.alternarDia(1, 1, evento(true));

    expect(ultimo?.horarios).toEqual([
      { dia_semana: 1, hora_local: '08:30' },
      { dia_semana: 1, hora_local: '08:30' },
    ]);
    expect(ultimo?.valido).toBe(false);
  });

  it('rechaza horas inválidas y permite eliminar un horario', () => {
    let ultimo: { horarios: { dia_semana: number; hora_local: string }[]; valido: boolean } | undefined;
    component.cambio.subscribe((cambio) => (ultimo = cambio));

    component.agregarHorario();
    component.actualizarHora(0, evento('25:00'));
    component.alternarDia(0, 2, evento(true));
    expect(ultimo?.valido).toBe(false);

    component.quitarHorario(0);
    expect(ultimo?.horarios).toEqual([]);
    expect(ultimo?.valido).toBe(false);
  });
});
