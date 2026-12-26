import { describe, expect, it } from 'vitest';
import type { Meal } from '../../src/types';
import { activeDay, formatDayLabel, instantForMeal, shiftLocalDate, toLocalDateString } from '../../src/utils/date';
import { findMealPatterns, normalizeMealText, rankPatterns } from '../../src/utils/mealPatterns';
import { scrub, stripQuery } from '../../src/services/errorReporting';
import { functionErrorMessage } from '../../src/services/functionError';
import { isStrongPassword } from '../../src/services/authService';

const meal = (description: string, extra: Partial<Meal> = {}): Meal => ({
    id: description,
    date: '2026-12-01',
    time: '08:00',
    moment: 'desayuno',
    description,
    kcal: 300,
    proteinG: 20,
    isEstimated: true,
    ...extra
});

describe('fechas', () => {
    it('cambia de mes y de año', () => {
        expect(shiftLocalDate('2026-12-31', 1)).toBe('2027-01-01');
        expect(shiftLocalDate('2028-03-01', -1)).toBe('2028-02-29');
    });

    it('nombra hoy y ayer', () => {
        expect(formatDayLabel(toLocalDateString())).toBe('Hoy');
        expect(formatDayLabel(shiftLocalDate(toLocalDateString(), -1))).toBe('Ayer');
    });
});

describe('cierre del día', () => {
    const at = (value: string) => new Date(`${value}:00`);

    it('después de medianoche sigue en el día anterior hasta las 4', () => {
        expect(activeDay(at('2026-03-09T23:59'), null)).toBe('2026-03-09');
        expect(activeDay(at('2026-03-10T00:30'), null)).toBe('2026-03-09');
        expect(activeDay(at('2026-03-10T03:59'), null)).toBe('2026-03-09');
        expect(activeDay(at('2026-03-10T04:00'), null)).toBe('2026-03-10');
    });

    it('cerrar el día después de medianoche abre el siguiente; cerrarlo antes, no', () => {
        expect(activeDay(at('2026-03-10T00:30'), at('2026-03-10T00:10').toISOString())).toBe('2026-03-10');
        expect(activeDay(at('2026-03-10T00:30'), at('2026-03-09T22:00').toISOString())).toBe('2026-03-09');
    });

    it('una hora de madrugada cae en el calendario siguiente solo si ya pasó', () => {
        const now = at('2026-03-10T00:40');
        expect(instantForMeal('2026-03-09', '00:30', now)).toEqual(at('2026-03-10T00:30'));
        expect(instantForMeal('2026-03-10', '00:30', now)).toEqual(at('2026-03-10T00:30'));
        expect(instantForMeal('2026-03-09', '23:30', now)).toEqual(at('2026-03-09T23:30'));
    });
});

describe('comidas habituales', () => {
    it('ignora tildes, mayúsculas y signos', () => {
        expect(normalizeMealText('  Café, con LECHE!')).toBe('cafe con leche');
    });

    it('propone solo lo repetido 3 veces y prefiere el valor corregido', () => {
        const meals = [
            meal('Arepa'),
            meal('arepa'),
            meal('AREPA', { kcal: 250, isEstimated: false, date: '2026-11-01' }),
            meal('Sopa'),
            meal('Sopa')
        ];
        const patterns = findMealPatterns(meals);
        expect(patterns).toHaveLength(1);
        expect(patterns[0]).toMatchObject({ count: 3, kcal: 250, moment: 'desayuno' });
    });

    it('ordena por cercanía a la hora actual', () => {
        const meals = ['a', 'a', 'a'].map((name) => meal(name)).concat(['b', 'b', 'b'].map((name) => meal(name, { time: '20:00' })));
        expect(rankPatterns(findMealPatterns(meals), 19)[0].key).toBe('b');
    });
});

describe('servicios puros', () => {
    it('distingue el límite diario de otros errores', async () => {
        expect(await functionErrorMessage({ context: { status: 429 } }, 'x')).toContain('límite');
        expect(await functionErrorMessage({ context: { status: 500 } }, 'x')).toBe('x');
        expect(await functionErrorMessage(null, 'x')).toBe('x');
    });

    it('quita parámetros de las URL que se reportan', () => {
        expect(stripQuery('GET https://a.b/c?user_id=eq.123&p=1')).toBe('GET https://a.b/c');
        expect(stripQuery('¿Seguro que deseas salir?')).toBe('¿Seguro que deseas salir?');
        expect(scrub({ spans: [{ description: 'GET /c?x=1', data: { 'http.query': 'x=1', url: './?pulso=animo' } }] })).toEqual({
            spans: [{ description: 'GET /c', data: { url: './' } }]
        });
    });

    it('exige 8 caracteres con letras y números', () => {
        expect(isStrongPassword('abc12345')).toBe(true);
        expect(isStrongPassword('abcdefgh')).toBe(false);
        expect(isStrongPassword('a1')).toBe(false);
    });
});
