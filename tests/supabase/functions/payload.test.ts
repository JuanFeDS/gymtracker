import { describe, expect, it } from 'vitest';
import { buildPayload } from '../../../supabase/functions/daily-report/payload';

const base = {
    day: '2026-03-12',
    zone: 'America/Bogota',
    goals: { kcal: 2500, proteina_g: 120 },
    gymAvailable: true,
    note: '',
    sleepHours: null,
    meals: [
        {
            day: '2026-03-12',
            eaten_at: '2026-03-12T17:30:00Z',
            moment: 'almuerzo',
            description: 'Arroz con pollo',
            kcal: 700,
            protein_g: 40.25
        },
        { day: '2026-03-11', eaten_at: '2026-03-12T03:00:00Z', moment: 'cena', description: 'Arepa', kcal: 300, protein_g: 8 }
    ],
    weights: [{ value: 70.4, measured_at: '2026-03-12T12:00:00Z' }],
    workouts: [
        { started_at: '2026-03-10T22:00:00Z', notes: null, workout_sets: [{ reps: 8, weight_kg: 40, exercises: { name: 'Sentadilla' } }] }
    ],
    profile: { gym_days_per_week: 3, sleep_goal_hours: 7.5 },
    nights: [{ day: '2026-03-12', hours: 6.5, quality: 3 }]
};

describe('datos del resumen del día', () => {
    it('separa los días según la zona de la persona', () => {
        const payload = buildPayload(base);
        expect(payload.comidas_de_hoy).toEqual([
            { hora: '12:30', momento: 'almuerzo', descripcion: 'Arroz con pollo', kcal: 700, proteina_g: 40.25 }
        ]);
        expect(Object.keys(payload.totales_ultimos_7_dias)).toEqual(['2026-03-12', '2026-03-11']);
        expect(payload.meta_gimnasio).toEqual({ dias_por_semana: 3, dias_entrenados_esta_semana: 1, dias_que_quedan_contando_manana: 3 });
        expect(payload.entrenamientos_ultimos_14_dias[0].ejercicios).toEqual({ Sentadilla: ['8x40kg'] });
        expect(payload.horas_dormidas_anoche).toBe(6.5);
        expect(payload.manana).toEqual({ dia: '2026-03-13', disponibilidad_gimnasio: true, nota: null });
    });

    it('funciona sin perfil ni registros', () => {
        const payload = buildPayload({ ...base, meals: [], workouts: [], weights: [], nights: [], profile: null });
        expect(payload.meta_gimnasio.dias_por_semana).toBeNull();
        expect(payload.sueno.meta_horas).toBeNull();
        expect(payload.horas_dormidas_anoche).toBeNull();
    });
});
