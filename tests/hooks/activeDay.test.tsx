// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDatabase } from '../helpers/database';

const db = fakeDatabase();
vi.mock('../../src/services/supabaseClient', () => ({ supabase: { from: db.from } }));

const { useActiveDay } = await import('../../src/hooks/useActiveDay');

describe('día activo de madrugada', () => {
    beforeEach(() => {
        db.reset();
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-03-10T00:30:00'));
    });
    afterEach(() => {
        cleanup();
        vi.useRealTimers();
    });

    it('sigue en ayer y pasa a hoy cuando se cierra el día', async () => {
        db.answer('daily_reports', { data: null }, { data: { updated_at: new Date('2026-03-10T00:10:00').toISOString() } });
        const { result } = renderHook(() => useActiveDay('ana'));
        await waitFor(() => expect(db.used('daily_reports', 'eq')).toContainEqual(['day', '2026-03-09']));
        expect(result.current.day).toBe('2026-03-09');
        act(() => result.current.refresh());
        await waitFor(() => expect(result.current.day).toBe('2026-03-10'));
    });
});
