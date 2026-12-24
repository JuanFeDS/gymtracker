import { useEffect, useState } from 'react';
import { fetchSleepGoal, fetchSleepLogs, saveSleepLog, type SleepLog } from '../services/sleepService';
import { shiftLocalDate } from '../utils/date';
import LoadError from './LoadError';

interface SleepCardProps {
    userId: string;
    today: string;
}

const NIGHTS = 7;
const DEFAULT_GOAL = 7.5;
const DEFAULT_BED = '23:00';
const DEFAULT_WAKE = '06:30';

const hoursBetween = (bedtime: string, wakeTime: string) => {
    const [bedH, bedM] = bedtime.split(':').map(Number);
    const [wakeH, wakeM] = wakeTime.split(':').map(Number);
    const minutes = (wakeH * 60 + wakeM - (bedH * 60 + bedM) + 1440) % 1440;
    return Math.round((minutes / 60) * 100) / 100;
};
const formatHours = (hours: number) => {
    const whole = Math.floor(hours);
    const minutes = Math.round((hours - whole) * 60);
    return minutes === 60 ? `${whole + 1} h` : `${whole} h ${minutes > 0 ? `${String(minutes).padStart(2, '0')} min` : ''}`.trim();
};
const dayLetter = (dateString: string) => {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('es-CO', { weekday: 'narrow' }).toUpperCase();
};

const SleepCard: React.FC<SleepCardProps> = ({ userId, today }) => {
    const [logs, setLogs] = useState<SleepLog[]>([]);
    const [goal, setGoal] = useState<number | null>(null);
    const [editing, setEditing] = useState(false);
    const [bedtime, setBedtime] = useState(DEFAULT_BED);
    const [wakeTime, setWakeTime] = useState(DEFAULT_WAKE);
    const [quality, setQuality] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [loadFailed, setLoadFailed] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            const [result, goalHours] = await Promise.all([
                fetchSleepLogs(userId, shiftLocalDate(today, -(NIGHTS - 1)), today),
                fetchSleepGoal(userId)
            ]);
            if (cancelled) return;
            setLoaded(true);
            setLoadFailed(!result.success);
            setLogs(result.data ?? []);
            setGoal(goalHours);
            const last = (result.data ?? []).at(-1);
            if (last?.bedtime) setBedtime(last.bedtime);
            if (last?.wakeTime) setWakeTime(last.wakeTime);
        })();
        return () => {
            cancelled = true;
        };
    }, [userId, today, attempt]);

    const target = goal ?? DEFAULT_GOAL;
    const todayLog = logs.find((log) => log.day === today) ?? null;
    const previous = [...logs].reverse().find((log) => log.day !== today) ?? null;
    const shown = todayLog ?? previous;
    const nights = Array.from({ length: NIGHTS }, (_, index) => {
        const day = shiftLocalDate(today, index - (NIGHTS - 1));
        return { day, hours: logs.find((log) => log.day === day)?.hours ?? 0 };
    });
    const preview = hoursBetween(bedtime, wakeTime);

    const startEditing = () => {
        if (todayLog?.bedtime) setBedtime(todayLog.bedtime);
        if (todayLog?.wakeTime) setWakeTime(todayLog.wakeTime);
        setQuality(todayLog?.quality ?? null);
        setError('');
        setEditing(true);
    };

    const submit = async () => {
        setSaving(true);
        setError('');
        const log: SleepLog = { day: today, bedtime, wakeTime, hours: preview, quality };
        const result = await saveSleepLog(userId, log);
        setSaving(false);
        if (!result.success) return setError(result.error ?? 'No se pudo guardar.');
        setLogs((prev) => [...prev.filter((item) => item.day !== today), log].sort((a, b) => a.day.localeCompare(b.day)));
        setEditing(false);
    };

    const width = 320;
    const height = 96;
    const baseline = height - 18;
    const top = 8;
    const max = Math.max(10, target + 1, ...nights.map((night) => night.hours));
    const yFor = (hours: number) => baseline - (hours / max) * (baseline - top);
    const slot = width / NIGHTS;
    const barWidth = slot * 0.5;

    return (
        <section className="tile tile--ink sleep-card" aria-label="Sueño">
            <div className="sleep-card__head">
                <div>
                    <div className="tile__label">Sueño</div>
                    {loadFailed ? (
                        <LoadError message="No se pudo cargar tu sueño." onRetry={() => setAttempt((value) => value + 1)} />
                    ) : !loaded ? (
                        <p className="sleep-card__big sleep-card__big--empty">Cargando...</p>
                    ) : shown ? (
                        <p className="sleep-card__big">
                            {formatHours(shown.hours)}
                            <small>{todayLog ? 'anoche' : 'última noche registrada'} · meta {formatHours(target)}</small>
                        </p>
                    ) : (
                        <p className="sleep-card__big sleep-card__big--empty">Sin registros<small>meta {formatHours(target)}</small></p>
                    )}
                </div>
                {!editing && loaded && !loadFailed && <button className="btn-main btn-main--accent sleep-card__cta" onClick={startEditing}>{todayLog ? 'Editar' : 'Registrar'}</button>}
            </div>

            {editing ? (
                <div className="sleep-form">
                    <div className="sleep-form__times">
                        <label className="pfield">
                            <span>Te acostaste</span>
                            <input className="field" type="time" value={bedtime} onChange={(e) => setBedtime(e.target.value)} />
                        </label>
                        <label className="pfield">
                            <span>Te levantaste</span>
                            <input className="field" type="time" value={wakeTime} onChange={(e) => setWakeTime(e.target.value)} />
                        </label>
                    </div>
                    <p className="sleep-form__sum">Dormiste <strong>{formatHours(preview)}</strong></p>
                    <div className="pfield">
                        <span>¿Cómo te sentiste? (1 mal · 5 genial)</span>
                        <div className="segmented" role="group" aria-label="Calidad del sueño">
                            {[1, 2, 3, 4, 5].map((value) => (
                                <button key={value} type="button" aria-pressed={quality === value} onClick={() => setQuality(quality === value ? null : value)}>{value}</button>
                            ))}
                        </div>
                    </div>
                    {error && <p className="notice notice--error">{error}</p>}
                    <div className="sleep-form__actions">
                        <button className="btn-main btn-main--accent" disabled={saving || preview <= 0} onClick={submit}>{saving ? 'Guardando...' : 'Guardar'}</button>
                        <button className="btn-text" onClick={() => setEditing(false)}>Cancelar</button>
                    </div>
                </div>
            ) : (
                <svg className="sleep-bars" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Horas de sueño de las últimas 7 noches">
                    <line x1="0" x2={width} y1={yFor(target)} y2={yFor(target)} className="sleep-bars__goal" />
                    {nights.map((night, index) => {
                        const x = index * slot + (slot - barWidth) / 2;
                        const barHeight = night.hours > 0 ? baseline - yFor(night.hours) : 3;
                        const reached = night.hours >= target;
                        return (
                            <g key={night.day}>
                                <rect x={x} y={baseline - barHeight} width={barWidth} height={barHeight} rx={5} className={night.hours === 0 ? 'sleep-bars__bar sleep-bars__bar--none' : reached ? 'sleep-bars__bar sleep-bars__bar--ok' : 'sleep-bars__bar'} />
                                {night.hours > 0 && <text x={x + barWidth / 2} y={baseline - barHeight - 4} textAnchor="middle" className="sleep-bars__val">{String(Math.round(night.hours * 10) / 10).replace('.', ',')}</text>}
                                <text x={x + barWidth / 2} y={height - 4} textAnchor="middle" className="sleep-bars__day">{dayLetter(night.day)}</text>
                            </g>
                        );
                    })}
                </svg>
            )}
        </section>
    );
};

export default SleepCard;
