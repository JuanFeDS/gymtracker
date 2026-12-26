import SetIcon from './SetIcon';
import type { Workout } from '../services/workoutService';

interface WorkoutSummaryProps {
    workouts: Workout[];
    goal: number | null;
    onChangeGoal: (days: number) => void;
}

const WEEKS = 8;
const DAY_LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const DEFAULT_GOAL = 3;

const dateKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
const mondayOf = (date: Date) => {
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    return start;
};
const formatVolume = (kg: number) => `${Math.round(kg).toLocaleString('es-CO')} kg`;
const weekLabel = (monday: Date) => monday.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace('.', '');

const WorkoutSummary: React.FC<WorkoutSummaryProps> = ({ workouts, goal, onChangeGoal }) => {
    const target = goal ?? DEFAULT_GOAL;
    const today = new Date();
    const thisMonday = mondayOf(today);

    const weeks = Array.from({ length: WEEKS }, (_, index) => {
        const monday = new Date(thisMonday);
        monday.setDate(monday.getDate() - 7 * (WEEKS - 1 - index));
        const nextMonday = new Date(monday);
        nextMonday.setDate(nextMonday.getDate() + 7);
        const inWeek = workouts.filter((workout) => {
            const started = new Date(workout.startedAt);
            return started >= monday && started < nextMonday;
        });
        const days = new Set(inWeek.map((workout) => dateKey(new Date(workout.startedAt))));
        return {
            monday,
            days: days.size,
            dayKeys: days,
            sets: inWeek.reduce((total, workout) => total + workout.sets.length, 0),
            volume: inWeek.reduce((total, workout) => total + workout.sets.reduce((sum, set) => sum + set.weightKg * set.reps, 0), 0)
        };
    });

    const current = weeks[WEEKS - 1];
    let streak = 0;
    for (let index = WEEKS - 1; index >= 0; index -= 1) {
        if (weeks[index].days >= target) streak += 1;
        else if (index !== WEEKS - 1) break;
    }

    const width = 320;
    const height = 140;
    const baseline = height - 24;
    const top = 14;
    const slot = width / WEEKS;
    const barWidth = slot * 0.56;
    const maxDays = Math.max(7, target);
    const yFor = (days: number) => baseline - (days / maxDays) * (baseline - top);

    return (
        <section className="tile tile--ink wk-summary" aria-label="Resumen semanal">
            <div className="wk-summary__top">
                <div>
                    <p className="wk-summary__eyebrow">Esta semana</p>
                    <p className="wk-summary__big">
                        {current.days}
                        <small> de {target} días</small>
                    </p>
                </div>
                <div className="wk-goal" role="group" aria-label="Meta de días por semana">
                    <button type="button" aria-label="Menos días" disabled={target <= 1} onClick={() => onChangeGoal(target - 1)}>
                        −
                    </button>
                    <span>
                        <strong>{target}</strong> días/sem
                    </span>
                    <button type="button" aria-label="Más días" disabled={target >= 7} onClick={() => onChangeGoal(target + 1)}>
                        +
                    </button>
                </div>
            </div>

            <ul className="wk-days" aria-label="Días de esta semana">
                {DAY_LETTERS.map((letter, index) => {
                    const day = new Date(thisMonday);
                    day.setDate(day.getDate() + index);
                    const done = current.dayKeys.has(dateKey(day));
                    const isToday = dateKey(day) === dateKey(today);
                    return (
                        <li key={letter} className={`${done ? 'is-done' : ''} ${isToday ? 'is-today' : ''}`}>
                            <span>{done ? <SetIcon name="serie-hecha" size={30} /> : ''}</span>
                            <small>{letter}</small>
                        </li>
                    );
                })}
            </ul>

            <svg
                className="wk-bars"
                viewBox={`0 0 ${width} ${height}`}
                role="img"
                aria-label="Días de gimnasio por semana, últimas 8 semanas"
            >
                <line x1="0" x2={width} y1={yFor(target)} y2={yFor(target)} className="wk-bars__goal" />
                {weeks.map((week, index) => {
                    const x = index * slot + (slot - barWidth) / 2;
                    const barHeight = week.days === 0 ? 3 : baseline - yFor(week.days);
                    const isNow = index === WEEKS - 1;
                    return (
                        <g key={week.monday.toISOString()}>
                            <rect
                                x={x}
                                y={baseline - barHeight}
                                width={barWidth}
                                height={barHeight}
                                rx={5}
                                className={isNow ? 'wk-bars__bar wk-bars__bar--now' : 'wk-bars__bar'}
                                style={{ animationDelay: `${index * 50}ms` }}
                            />
                            {week.days > 0 && (
                                <text x={x + barWidth / 2} y={baseline - barHeight - 5} textAnchor="middle" className="wk-bars__val">
                                    {week.days}
                                </text>
                            )}
                            {index % 2 === 1 && (
                                <text x={x + barWidth / 2} y={height - 6} textAnchor="middle" className="wk-bars__label">
                                    {weekLabel(week.monday)}
                                </text>
                            )}
                        </g>
                    );
                })}
            </svg>

            <div className="wk-summary__stats">
                <div>
                    <strong>{current.sets}</strong>
                    <span>series</span>
                </div>
                <div>
                    <strong>{formatVolume(current.volume)}</strong>
                    <span>volumen</span>
                </div>
                <div className="wk-summary__streak">
                    <SetIcon name="racha" size={30} />
                    <strong>{streak}</strong>
                    <span>{streak === 1 ? 'semana' : 'semanas'} cumpliendo</span>
                </div>
            </div>
        </section>
    );
};

export default WorkoutSummary;
