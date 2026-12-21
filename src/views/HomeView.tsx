import { useEffect, useMemo, useState } from 'react';
import type { Meal, WeightLog } from '../types';
import Metric from '../components/Metric';
import { useMealGoals } from '../hooks/useMealGoals';
import { fetchMeals } from '../services/mealService';
import { shiftLocalDate, toLocalDateString } from '../utils/date';

interface HomeViewProps {
    userId: string;
    weightLogs: WeightLog[];
    onNavigate: (tab: string) => void;
}

type ChartMetric = 'kcal' | 'proteinG';

const DAYS = 7;
const RECENT_MEALS = 3;

const formatWeight = (value: number) => value.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const dayLetter = (dateString: string) => {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('es-CO', { weekday: 'narrow' }).toUpperCase();
};

const WeekChart: React.FC<{ values: Array<{ date: string; value: number }>; goal: number | null; unit: string }> = ({ values, goal, unit }) => {
    const width = 320;
    const height = 150;
    const top = 16;
    const bottom = 26;
    const plotHeight = height - top - bottom;
    const max = Math.max(...values.map((item) => item.value), goal ?? 0, 1) * 1.1;
    const slot = width / values.length;
    const barWidth = slot * 0.56;
    const yFor = (value: number) => top + plotHeight * (1 - value / max);
    const todayIndex = values.length - 1;

    return (
        <svg className="week-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${unit} de los últimos ${DAYS} días`}>
            {goal !== null && goal > 0 && (
                <g>
                    <line x1="0" x2={width} y1={yFor(goal)} y2={yFor(goal)} className="week-chart__goal" />
                    <text x={width} y={yFor(goal) - 5} textAnchor="end" className="week-chart__goal-label">meta</text>
                </g>
            )}
            {values.map((item, index) => {
                const barHeight = Math.max(item.value > 0 ? (item.value / max) * plotHeight : 0, item.value > 0 ? 3 : 0);
                const x = index * slot + (slot - barWidth) / 2;
                const isToday = index === todayIndex;
                return (
                    <g key={item.date}>
                        <rect
                            x={x}
                            y={top + plotHeight - barHeight}
                            width={barWidth}
                            height={barHeight}
                            rx="6"
                            className={isToday ? 'week-chart__bar week-chart__bar--today' : 'week-chart__bar'}
                        />
                        {item.value > 0 && (
                            <text x={x + barWidth / 2} y={top + plotHeight - barHeight - 5} textAnchor="middle" className="week-chart__value">
                                {Math.round(item.value)}
                            </text>
                        )}
                        <text x={x + barWidth / 2} y={height - 6} textAnchor="middle" className={isToday ? 'week-chart__day week-chart__day--today' : 'week-chart__day'}>
                            {dayLetter(item.date)}
                        </text>
                    </g>
                );
            })}
        </svg>
    );
};

const HomeView: React.FC<HomeViewProps> = ({ userId, weightLogs, onNavigate }) => {
    const today = toLocalDateString();
    const [meals, setMeals] = useState<Meal[]>([]);
    const [loading, setLoading] = useState(true);
    const [chartMetric, setChartMetric] = useState<ChartMetric>('kcal');
    const { goals } = useMealGoals();

    useEffect(() => {
        let cancelled = false;
        (async () => {
            const result = await fetchMeals(userId, shiftLocalDate(today, -(DAYS - 1)), today);
            if (!cancelled) {
                setMeals(result.data ?? []);
                setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [userId, today]);

    const todayMeals = useMemo(() => meals.filter((meal) => meal.date === today), [meals, today]);
    const totals = useMemo(
        () => todayMeals.reduce((acc, meal) => ({ kcal: acc.kcal + (meal.kcal ?? 0), proteinG: acc.proteinG + (meal.proteinG ?? 0) }), { kcal: 0, proteinG: 0 }),
        [todayMeals]
    );

    const series = useMemo(
        () => Array.from({ length: DAYS }, (_, index) => {
            const date = shiftLocalDate(today, index - (DAYS - 1));
            const value = meals.filter((meal) => meal.date === date).reduce((sum, meal) => sum + (meal[chartMetric] ?? 0), 0);
            return { date, value };
        }),
        [meals, today, chartMetric]
    );

    const latestWeight = weightLogs[0];
    const previousWeight = weightLogs[1];
    const delta = latestWeight && previousWeight ? Number((latestWeight.weight - previousWeight.weight).toFixed(1)) : null;
    const recent = [...todayMeals].reverse().slice(0, RECENT_MEALS);
    const chartGoal = chartMetric === 'kcal' ? goals.kcal : goals.proteinG;

    return (
        <div>
            <section>
                <div className="day-summary">
                    <Metric kind="kcal" label="Calorías hoy" value={totals.kcal} unit="kcal" goal={goals.kcal} />
                    <Metric kind="protein" label="Proteína hoy" value={totals.proteinG} unit="g" goal={goals.proteinG} />
                </div>
            </section>

            <section className="home-weight">
                <div>
                    <div className="metric__label">Peso</div>
                    {latestWeight ? (
                        <div className="home-weight__value">{formatWeight(latestWeight.weight)}<small>kg</small></div>
                    ) : (
                        <div className="metric__goal">Aún sin registro</div>
                    )}
                </div>
                {delta !== null && (
                    <div className={`weight-hero__delta weight-hero__delta--${delta === 0 ? 'flat' : delta > 0 ? 'up' : 'down'}`}>
                        {delta === 0 ? 'Igual' : `${delta > 0 ? '+' : '−'}${formatWeight(Math.abs(delta))} kg`}
                    </div>
                )}
            </section>

            <div className="quick-actions">
                <button className="btn-main" onClick={() => onNavigate('meals')}>Registrar comida</button>
                <button className="btn-main btn-main--soft" onClick={() => onNavigate('weight')}>Registrar peso</button>
            </div>

            <section className="rows">
                <div className="chart-head">
                    <h2 className="rows__title" style={{ marginBottom: 0 }}>Últimos {DAYS} días</h2>
                    <div className="segmented" role="group" aria-label="Métrica del gráfico">
                        <button type="button" aria-pressed={chartMetric === 'kcal'} onClick={() => setChartMetric('kcal')}>Calorías</button>
                        <button type="button" aria-pressed={chartMetric === 'proteinG'} onClick={() => setChartMetric('proteinG')}>Proteína</button>
                    </div>
                </div>
                <WeekChart values={series} goal={chartGoal} unit={chartMetric === 'kcal' ? 'Calorías' : 'Proteína'} />
            </section>

            <section className="rows">
                <h2 className="rows__title">Lo último de hoy</h2>
                {recent.length > 0 ? (
                    <ul style={{ padding: 0 }}>
                        {recent.map((meal) => (
                            <li key={meal.id} className="row row--compact" style={{ listStyle: 'none' }}>
                                <span className="row__time">{meal.time}</span>
                                <span className="row__text" style={{ margin: 0 }}>{meal.description}</span>
                                <span className="row__kcal" style={{ fontSize: '1rem' }}>{meal.kcal ?? '–'}</span>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="empty" style={{ marginTop: 0 }}>{loading ? 'Cargando...' : 'Todavía no registras nada hoy.'}</p>
                )}
            </section>
        </div>
    );
};

export default HomeView;
