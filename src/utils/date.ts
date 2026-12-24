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

export const formatDayLabel = (dateString: string): string => {
    const today = toLocalDateString();
    if (dateString === today) return 'Hoy';
    if (dateString === shiftLocalDate(today, -1)) return 'Ayer';
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' });
};

export const dayLetter = (dateString: string) => {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('es-CO', { weekday: 'narrow' }).toUpperCase();
};
