import { useState } from 'react';
import type { MealMoment } from '../types';
import ConfirmDialog from '../components/ConfirmDialog';
import MealCard from '../components/MealCard';
import { useMealGoals } from '../hooks/useMealGoals';
import { useMeals } from '../hooks/useMeals';
import { formatDayLabel, shiftLocalDate, toLocalDateString } from '../utils/date';

interface MealsViewProps {
    userId: string;
}

const MOMENTS: Array<{ id: MealMoment; label: string }> = [
    { id: 'desayuno', label: 'Desayuno' },
    { id: 'almuerzo', label: 'Almuerzo' },
    { id: 'merienda', label: 'Merienda' },
    { id: 'cena', label: 'Cena' },
    { id: 'otro', label: 'Otro' }
];

const EXAMPLES = [
    'Chocolate caliente con leche y 6 saltinas',
    '100 g de arroz y 135 g de carne asada',
    'Sándwich de jamón y queso con un vaso de leche'
];

const momentForHour = (hour: number): MealMoment => {
    if (hour < 10) return 'desayuno';
    if (hour < 15) return 'almuerzo';
    if (hour < 19) return 'merienda';
    return 'cena';
};

const currentTime = () => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

const formatNumber = (value: number) => Math.round(value).toLocaleString('es-CO');

const Metric: React.FC<{ kind: 'kcal' | 'protein'; label: string; value: number; unit: string; goal: number | null }> = ({ kind, label, value, unit, goal }) => (
    <div className={`metric metric--${kind}`}>
        <div className="metric__label">{label}</div>
        <div className="metric__value">
            {formatNumber(value)}
            <small>{unit}</small>
        </div>
        {goal !== null && goal > 0 ? (
            <>
                <div className="metric__bar"><span style={{ width: `${Math.min((value / goal) * 100, 100)}%` }} /></div>
                <div className="metric__goal">de {formatNumber(goal)} {unit}</div>
            </>
        ) : (
            <div className="metric__goal">Sin meta todavía</div>
        )}
    </div>
);

const MealsView: React.FC<MealsViewProps> = ({ userId }) => {
    const today = toLocalDateString();
    const [date, setDate] = useState(today);
    const [description, setDescription] = useState('');
    const [moment, setMoment] = useState<MealMoment>(() => momentForHour(new Date().getHours()));
    const [time, setTime] = useState(currentTime);
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
    const [editingGoals, setEditingGoals] = useState(false);
    const [kcalGoalInput, setKcalGoalInput] = useState('');
    const [proteinGoalInput, setProteinGoalInput] = useState('');

    const { meals, totals, addMeal, correctMeal, deleteMeal, loading, saving, estimateFailed, error } = useMeals(userId, date);
    const { goals, saveGoals } = useMealGoals();

    const isToday = date === today;

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        const saved = await addMeal({ date, time: time || null, moment, description });
        if (saved) {
            setDescription('');
            setMoment(momentForHour(new Date().getHours()));
            setTime(isToday ? currentTime() : '');
        }
    };

    const changeDate = (nextDate: string) => {
        setDate(nextDate);
        setTime(nextDate === today ? currentTime() : '');
    };

    const startEditingGoals = () => {
        setKcalGoalInput(goals.kcal === null ? '' : String(goals.kcal));
        setProteinGoalInput(goals.proteinG === null ? '' : String(goals.proteinG));
        setEditingGoals(true);
    };

    const submitGoals = () => {
        const toGoal = (input: string) => {
            const parsed = Number(input);
            return input.trim() !== '' && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
        };
        saveGoals({ kcal: toGoal(kcalGoalInput), proteinG: toGoal(proteinGoalInput) });
        setEditingGoals(false);
    };

    const canSubmit = description.trim().length > 0 && !saving;

    return (
        <div>
            <div className="day-nav">
                <button onClick={() => changeDate(shiftLocalDate(date, -1))} aria-label="Día anterior">‹</button>
                <span className="day-nav__label">{formatDayLabel(date)}</span>
                <button onClick={() => changeDate(shiftLocalDate(date, 1))} disabled={isToday} aria-label="Día siguiente">›</button>
            </div>

            <section>
                <div className="day-summary">
                    <Metric kind="kcal" label="Calorías" value={totals.kcal} unit="kcal" goal={goals.kcal} />
                    <Metric kind="protein" label="Proteína" value={totals.proteinG} unit="g" goal={goals.proteinG} />
                </div>

                {editingGoals ? (
                    <div className="composer" style={{ marginTop: 'var(--spacing-lg)' }}>
                        <div className="composer__row">
                            <input className="field" type="number" inputMode="numeric" value={kcalGoalInput} onChange={(e) => setKcalGoalInput(e.target.value)} placeholder="Meta kcal" aria-label="Meta de calorías" style={{ width: 'auto', flex: 1 }} />
                            <input className="field" type="number" inputMode="numeric" value={proteinGoalInput} onChange={(e) => setProteinGoalInput(e.target.value)} placeholder="Meta proteína (g)" aria-label="Meta de proteína en gramos" style={{ width: 'auto', flex: 1 }} />
                        </div>
                        <div className="composer__row">
                            <button className="btn-main" onClick={submitGoals}>Guardar meta</button>
                            <button className="btn-text btn-text--muted" onClick={() => setEditingGoals(false)}>Cancelar</button>
                        </div>
                    </div>
                ) : (
                    <button className="btn-text" style={{ marginTop: 'var(--spacing-md)' }} onClick={startEditingGoals}>
                        {goals.kcal === null && goals.proteinG === null ? 'Definir meta' : 'Cambiar meta'}
                    </button>
                )}
            </section>

            <form onSubmit={handleSubmit} className="composer">
                <h3>¿Qué comiste?</h3>
                <textarea
                    className="field"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ej: 2 huevos revueltos, 1 arepa con queso y café con leche"
                    rows={3}
                    maxLength={600}
                />
                <div className="segmented" role="group" aria-label="Momento del día">
                    {MOMENTS.map((option) => (
                        <button key={option.id} type="button" aria-pressed={moment === option.id} onClick={() => setMoment(option.id)}>
                            {option.label}
                        </button>
                    ))}
                </div>
                <div className="composer__row">
                    <input className="field" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Hora" />
                    <button type="submit" disabled={!canSubmit} className="btn-main">
                        {saving ? 'Estimando...' : 'Registrar'}
                    </button>
                </div>
                {estimateFailed && !error && (
                    <p className="notice notice--warn">No se pudo estimar: la comida quedó guardada sin calorías. Corrígelas a mano.</p>
                )}
                {error && <p className="notice notice--error">{error}</p>}
            </form>

            {meals.length > 0 ? (
                <section className="rows">
                    <h2 className="rows__title">Comidas de {formatDayLabel(date).toLowerCase()}</h2>
                    <ul style={{ padding: 0 }}>
                        {meals.map((meal) => (
                            <MealCard key={meal.id} meal={meal} onCorrect={correctMeal} onDelete={setDeleteConfirm} />
                        ))}
                    </ul>
                </section>
            ) : (
                <section className="empty">
                    {loading ? (
                        <p>Cargando...</p>
                    ) : (
                        <>
                            <h3>Aún no hay comidas {isToday ? 'hoy' : 'ese día'}.</h3>
                            <p>Escribe lo que comiste, aunque sea aproximado. Probemos con uno de estos:</p>
                            <div className="examples" style={{ marginTop: 'var(--spacing-md)' }}>
                                {EXAMPLES.map((example) => (
                                    <button key={example} type="button" onClick={() => setDescription(example)}>{example}</button>
                                ))}
                            </div>
                        </>
                    )}
                </section>
            )}

            <ConfirmDialog
                open={deleteConfirm !== null}
                onClose={() => setDeleteConfirm(null)}
                onConfirm={() => {
                    if (deleteConfirm) {
                        deleteMeal(deleteConfirm);
                    }
                }}
                title="Eliminar comida"
                message="¿Seguro que deseas eliminar esta comida?"
                confirmText="Eliminar"
                cancelText="Cancelar"
                danger={true}
            />
        </div>
    );
};

export default MealsView;
