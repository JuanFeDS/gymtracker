export const toLocalDateString = (date: Date = new Date()): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const shiftLocalDate = (dateString: string, days: number): string => {
    const [year, month, day] = dateString.split('-').map(Number);
    return toLocalDateString(new Date(year, month - 1, day + days));
};

export const DAY_CUTOFF_HOUR = 4;

// El día sigue abierto después de medianoche hasta que se cierra o llega la hora de corte.
export const activeDay = (now: Date, yesterdayClosedAt: string | null): string => {
    const today = toLocalDateString(now);
    if (now.getHours() >= DAY_CUTOFF_HOUR) return today;
    const closedTonight = yesterdayClosedAt !== null && toLocalDateString(new Date(yesterdayClosedAt)) === today;
    return closedTonight ? today : shiftLocalDate(today, -1);
};

// Una hora de madrugada puede ser del día siguiente en el calendario, salvo que todavía no haya llegado.
export const instantForMeal = (day: string, time: string, now: Date = new Date()): Date => {
    const sameDay = new Date(`${day}T${time}:00`);
    if (sameDay.getHours() >= DAY_CUTOFF_HOUR) return sameDay;
    const nextDay = new Date(`${shiftLocalDate(day, 1)}T${time}:00`);
    return nextDay.getTime() <= now.getTime() + 5 * 60000 ? nextDay : sameDay;
};

export const formatDayLabel = (dateString: string, today: string = toLocalDateString()): string => {
    if (dateString === today) return 'Hoy';
    if (dateString === shiftLocalDate(today, -1)) return 'Ayer';
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
};

export const dayLetter = (dateString: string) => {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('es-CO', { weekday: 'narrow' }).toUpperCase();
};
