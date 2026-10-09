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

const fieldStyle: React.CSSProperties = {
    width: '100%',
    background: 'var(--surface-color)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-md)',
    padding: 'var(--spacing-md)',
    color: 'var(--text-main)',
    fontFamily: 'inherit'
};

const formatNumber = (value: number) => Math.round(value).toLocaleString('es-CO');

const ProgressBar: React.FC<{ label: string; value: number; unit: string; goal: number | null }> = ({ label, value, unit, goal }) => (
    <div className="flex flex-col" style={{ gap: '6px' }}>
        <div className="flex justify-between items-center">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{label}</span>
            <span style={{ fontWeight: 700 }}>
                {formatNumber(value)} {unit}
                {goal !== null && <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}> / {formatNumber(goal)}</span>}
            </span>
        </div>
        {goal !== null && goal > 0 && (
            <div style={{ height: '6px', borderRadius: 'var(--radius-full)', background: 'var(--border)', overflow: 'hidden' }}>
                <div
                    style={{
                        height: '100%',
                        width: `${Math.min((value / goal) * 100, 100)}%`,
                        background: value >= goal ? 'var(--accent)' : 'var(--primary)',
                        transition: 'var(--transition-smooth)'
                    }}
                />
            </div>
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
        <div className="flex flex-col gap-md">
            <div className="flex justify-between items-center">
                <button
                    onClick={() => changeDate(shiftLocalDate(date, -1))}
                    aria-label="Día anterior"
                    className="glass"
                    style={{ width: '2.5rem', height: '2.5rem', borderRadius: 'var(--radius-md)', color: 'var(--text-main)' }}
                >
                    ‹
                </button>
                <span style={{ fontWeight: 700, textTransform: 'capitalize' }}>{formatDayLabel(date)}</span>
                <button
                    onClick={() => changeDate(shiftLocalDate(date, 1))}
                    disabled={isToday}
                    aria-label="Día siguiente"
                    className="glass"
                    style={{ width: '2.5rem', height: '2.5rem', borderRadius: 'var(--radius-md)', color: 'var(--text-main)', opacity: isToday ? 0.3 : 1 }}
                >
                    ›
                </button>
            </div>

            <div className="glass flex flex-col gap-md" style={{ padding: 'var(--spacing-lg)', borderRadius: 'var(--radius-lg)' }}>
                <div className="flex justify-between items-center">
                    <h3 style={{ margin: 0 }}>Total del día</h3>
                    <button
                        onClick={editingGoals ? () => setEditingGoals(false) : startEditingGoals}
                        style={{ fontSize: '0.8rem', color: 'var(--primary)' }}
                    >
                        {editingGoals ? 'Cancelar' : 'Meta'}
                    </button>
                </div>

                {editingGoals ? (
                    <div className="flex flex-col gap-sm">
                        <div className="flex gap-sm">
                            <label className="flex flex-col" style={{ flex: 1, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                Meta kcal
                                <input type="number" inputMode="numeric" value={kcalGoalInput} onChange={(e) => setKcalGoalInput(e.target.value)} placeholder="Sin meta" style={fieldStyle} />
                            </label>
                            <label className="flex flex-col" style={{ flex: 1, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                Meta proteína (g)
                                <input type="number" inputMode="numeric" value={proteinGoalInput} onChange={(e) => setProteinGoalInput(e.target.value)} placeholder="Sin meta" style={fieldStyle} />
                            </label>
                        </div>
                        <button
                            onClick={submitGoals}
                            style={{ height: '2.5rem', borderRadius: 'var(--radius-md)', background: 'var(--primary)', color: 'black', fontWeight: 700 }}
                        >
                            Guardar meta
                        </button>
                    </div>
                ) : (
                    <>
                        <ProgressBar label="Calorías" value={totals.kcal} unit="kcal" goal={goals.kcal} />
                        <ProgressBar label="Proteína" value={totals.proteinG} unit="g" goal={goals.proteinG} />
                        {goals.kcal === null && goals.proteinG === null && (
                            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>
                                Aún no hay meta. Defínela cuando tengas tu línea base.
                            </p>
                        )}
                    </>
                )}
            </div>

            <form onSubmit={handleSubmit} className="glass flex flex-col gap-sm" style={{ padding: 'var(--spacing-lg)', borderRadius: 'var(--radius-lg)' }}>
                <h3 style={{ margin: 0 }}>Registrar comida</h3>
                <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ej: 2 huevos revueltos, 1 arepa con queso, café con leche"
                    rows={3}
                    maxLength={600}
                    style={{ ...fieldStyle, resize: 'vertical' }}
                />
                <div className="flex gap-sm" style={{ flexWrap: 'wrap' }}>
                    {MOMENTS.map((option) => (
                        <button
                            key={option.id}
                            type="button"
                            onClick={() => setMoment(option.id)}
                            style={{
                                padding: '0.4rem 0.8rem',
                                borderRadius: 'var(--radius-full)',
                                fontSize: '0.8rem',
                                border: '1px solid',
                                borderColor: moment === option.id ? 'var(--primary)' : 'var(--border)',
                                background: moment === option.id ? 'var(--primary-glow)' : 'transparent',
                                color: moment === option.id ? 'var(--primary)' : 'var(--text-muted)'
                            }}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
                <div className="flex gap-sm">
                    <input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Hora" style={{ ...fieldStyle, width: '8.5rem' }} />
                    <button
                        type="submit"
                        disabled={!canSubmit}
                        style={{
                            flex: 1,
                            borderRadius: 'var(--radius-md)',
                            background: canSubmit ? 'var(--primary)' : 'var(--border)',
                            color: canSubmit ? 'black' : 'var(--text-muted)',
                            fontWeight: 700
                        }}
                    >
                        {saving ? 'Estimando...' : 'Registrar'}
                    </button>
                </div>
                {estimateFailed && !error && (
                    <p style={{ fontSize: '0.8rem', color: '#f59e0b', margin: 0 }}>
                        No se pudo estimar: la comida quedó guardada sin calorías. Corrígelas a mano.
                    </p>
                )}
                {error && <p style={{ fontSize: '0.8rem', color: '#ef4444', margin: 0 }}>{error}</p>}
            </form>

            <div className="flex flex-col gap-sm">
                {meals.map((meal) => (
                    <MealCard key={meal.id} meal={meal} onCorrect={correctMeal} onDelete={setDeleteConfirm} />
                ))}
                {loading && meals.length === 0 && <p style={{ textAlign: 'center', opacity: 0.5 }}>Cargando...</p>}
                {!loading && meals.length === 0 && <p style={{ textAlign: 'center', opacity: 0.5 }}>No hay comidas registradas este día</p>}
            </div>

            <ConfirmDialog
                open={deleteConfirm !== null}
                onClose={() => setDeleteConfirm(null)}
                onConfirm={() => {
                    if (deleteConfirm) {
                        deleteMeal(deleteConfirm);
                    }
                }}
                title="Eliminar comida"
                message="¿Seguro que deseas eliminar esta comida? Esta acción no se puede deshacer."
                confirmText="Eliminar"
                cancelText="Cancelar"
                danger={true}
            />
        </div>
    );
};

export default MealsView;
