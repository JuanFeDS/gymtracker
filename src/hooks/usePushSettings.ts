import { useEffect, useState } from 'react';
import { disablePush, enablePush, getPushState, sendTestPush } from '../services/pushService';
import type { PushState } from '../types';

export function usePushSettings(userId: string) {
    const [state, setState] = useState<PushState>('off');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');

    useEffect(() => {
        void getPushState().then(setState);
    }, []);

    const run = async (action: () => Promise<void>) => {
        setBusy(true);
        setMessage('');
        try {
            await action();
        } catch (error) {
            setMessage((error as Error).message);
        }
        setBusy(false);
    };

    return {
        state,
        busy,
        message,
        enable: () => run(async () => setState(await enablePush(userId))),
        test: () => run(async () => setMessage((await sendTestPush()) ? 'Aviso enviado.' : 'No se pudo enviar el aviso.')),
        disable: () => run(async () => setState(await disablePush()))
    };
}
