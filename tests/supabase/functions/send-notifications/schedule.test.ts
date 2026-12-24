import { describe, expect, it } from 'vitest';
import { dailyPlan, dayPart, DIMENSIONS, dueSlot, pickDimension } from '../../../../supabase/functions/send-notifications/schedule';

describe('dailyPlan', () => {
    it('programa 3 preguntas entre las 8 y las 21, separadas al menos 3 horas', () => {
        for (let i = 0; i < 500; i += 1) {
            const plan = dailyPlan(`persona-${i}`, '2026-12-24');
            expect(plan).toHaveLength(3);
            expect(plan[0]).toBeGreaterThanOrEqual(8 * 60);
            expect(plan[2]).toBeLessThan(21 * 60);
            expect(plan[1] - plan[0]).toBeGreaterThanOrEqual(180);
            expect(plan[2] - plan[1]).toBeGreaterThanOrEqual(180);
        }
    });

    it('da las mismas horas en cada ejecución del mismo día', () => {
        expect(dailyPlan('a', '2026-12-24')).toEqual(dailyPlan('a', '2026-12-24'));
        expect(dailyPlan('a', '2026-12-24')).not.toEqual(dailyPlan('a', '2026-12-25'));
    });
});

describe('dueSlot y pickDimension', () => {
    it('solo avisa dentro de los 30 minutos de gracia', () => {
        expect(dueSlot([600], 600)).toBe(600);
        expect(dueSlot([600], 629)).toBe(600);
        expect(dueSlot([600], 630)).toBeUndefined();
        expect(dueSlot([600], 599)).toBeUndefined();
    });

    it('divide el día en cuatro franjas', () => {
        expect([8 * 60, 12 * 60, 15 * 60, 18 * 60].map(dayPart)).toEqual([0, 1, 2, 3]);
    });

    it('elige la dimensión menos preguntada en la franja y respeta las excluidas', () => {
        const history = DIMENSIONS.filter((name) => name !== 'estres').map((dimension) => ({ dimension, minute: 500 }));
        expect(pickDimension(history, new Set(), 500)).toBe('estres');
        expect(pickDimension(history, new Set(DIMENSIONS), 500)).toBeUndefined();
    });
});
