import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { instantAt, localParts, safeZone } from '../../../../supabase/functions/send-notifications/time';

describe('hora local', () => {
    it('ida y vuelta en zonas con y sin horario de verano', () => {
        for (const zone of ['America/Bogota', 'Europe/Madrid', 'America/Santiago', 'Asia/Kolkata']) {
            for (let offset = 0; offset < 370; offset += 1) {
                const day = new Date(Date.UTC(2026, 0, 1 + offset)).toISOString().slice(0, 10);
                expect(localParts(instantAt(day, 735, zone), zone)).toEqual({ day, minute: 735 });
            }
        }
    });

    it('usa Bogotá si la zona no existe', () => {
        expect(safeZone('no/existe')).toBe('America/Bogota');
        expect(safeZone(null)).toBe('America/Bogota');
        expect(safeZone('Europe/Madrid')).toBe('Europe/Madrid');
    });

    it('las dos copias de time.ts son idénticas', () => {
        const copy = (name: string) => readFileSync(`supabase/functions/${name}/time.ts`, 'utf8').replace(/\r/g, '');
        expect(copy('daily-report')).toBe(copy('send-notifications'));
    });
});
