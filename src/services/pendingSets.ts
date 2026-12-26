import { loadJSON, removeKey, saveJSON } from '../utils/storage';
import { addSet } from './workoutService';
import type { NewSet, WorkoutSet } from '../types';

// rejected: el servidor la rechazó por sus datos; la persona decide si la descarta.
export type PendingSet = NewSet & { workoutId: string; rejected?: boolean };

// Una cola por cuenta: en un teléfono compartido no se envían series con la sesión de otra persona.
const keyOf = (userId: string) => `pendingSets:${userId}`;

export const pendingSets = (userId: string) => loadJSON<PendingSet[]>(keyOf(userId), []);

const store = (userId: string, sets: PendingSet[]) => (sets.length > 0 ? saveJSON(keyOf(userId), sets) : removeKey(keyOf(userId)));

export const queueSet = (userId: string, set: PendingSet) => store(userId, [...pendingSets(userId), set]);
export const dropPendingSet = (userId: string, setId: string) =>
    store(
        userId,
        pendingSets(userId).filter((item) => item.id !== setId)
    );

const markRejected = (userId: string, setId: string) =>
    store(
        userId,
        pendingSets(userId).map((item) => (item.id === setId ? { ...item, rejected: true } : item))
    );
export const rejectedSets = (userId: string) => pendingSets(userId).filter((item) => item.rejected);

export const asLocalSet = (set: PendingSet): WorkoutSet => ({ ...set, pending: true });

const flushing = new Map<string, Promise<string[]>>();

async function send(userId: string) {
    const sent: string[] = [];
    for (const { workoutId, ...set } of pendingSets(userId)) {
        if (!pendingSets(userId).some((item) => item.id === set.id)) continue;
        const result = await addSet(userId, workoutId, set);
        if (!result.success && result.offline) break;
        // Solo sale de la cola lo que llegó: un fallo pasajero (sesión vencida, servidor caído) no puede borrar series.
        if (result.rejected) markRejected(userId, set.id);
        if (!result.success) continue;
        sent.push(set.id);
        dropPendingSet(userId, set.id);
    }
    return sent;
}

// Dos avisos de conexión seguidos comparten el mismo envío.
export function flushPendingSets(userId: string) {
    const running = flushing.get(userId) ?? send(userId).finally(() => flushing.delete(userId));
    flushing.set(userId, running);
    return running;
}
