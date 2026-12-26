export const DEFAULT_ZONE = 'America/Bogota';

export const safeZone = (zone: unknown) => {
    if (typeof zone !== 'string' || !zone) return DEFAULT_ZONE;
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: zone });
        return zone;
    } catch {
        return DEFAULT_ZONE;
    }
};

const offsetMs = (instant: Date, zone: string) => {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat('en-US', {
            timeZone: zone,
            hourCycle: 'h23',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        })
            .formatToParts(instant)
            .map((part) => [part.type, Number(part.value)])
    );
    const local = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    return local - Math.floor(instant.getTime() / 1000) * 1000;
};

export const localParts = (instant: Date, zone: string) => {
    const local = new Date(instant.getTime() + offsetMs(instant, zone));
    return { day: local.toISOString().slice(0, 10), minute: local.getUTCHours() * 60 + local.getUTCMinutes() };
};

// Se corrige dos veces porque el desfase puede cambiar entre la estimación y el resultado (horario de verano).
export const instantAt = (day: string, minute: number, zone: string) => {
    const wall = Date.parse(`${day}T00:00:00Z`) + minute * 60000;
    const guess = wall - offsetMs(new Date(wall), zone);
    return new Date(wall - offsetMs(new Date(guess), zone));
};
