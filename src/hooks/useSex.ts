import { useEffect, useState } from 'react';
import { fetchObjective } from '../services/goalService';

// Elige el dibujo de los iconos de músculo.
export function useSex(userId: string) {
    const [sex, setSex] = useState<string | null>(null);

    useEffect(() => {
        void (async () => {
            const objective = await fetchObjective(userId);
            if (objective.success && objective.data) setSex(objective.data.sex);
        })();
    }, [userId]);

    return sex;
}
