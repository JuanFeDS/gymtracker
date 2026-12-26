import { useEffect } from 'react';
import { refreshNativePush } from '../services/nativePush';
import { saveTimezone } from '../services/userService';

// Al entrar, deja en el servidor la zona horaria y el registro de avisos de este dispositivo.
export function useDeviceSync(userId: string | undefined, onPushError: () => void) {
    useEffect(() => {
        if (userId) void saveTimezone(userId);
    }, [userId]);

    useEffect(() => {
        if (userId) refreshNativePush(userId).catch(onPushError);
    }, [userId, onPushError]);
}
