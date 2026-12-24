export const hoursBetween = (bedtime: string, wakeTime: string) => {
    const [bedH, bedM] = bedtime.split(':').map(Number);
    const [wakeH, wakeM] = wakeTime.split(':').map(Number);
    const minutes = (wakeH * 60 + wakeM - (bedH * 60 + bedM) + 1440) % 1440;
    return Math.round((minutes / 60) * 100) / 100;
};

export const formatHours = (hours: number) => {
    const whole = Math.floor(hours);
    const minutes = Math.round((hours - whole) * 60);
    return minutes === 60 ? `${whole + 1} h` : `${whole} h ${minutes > 0 ? `${String(minutes).padStart(2, '0')} min` : ''}`.trim();
};
