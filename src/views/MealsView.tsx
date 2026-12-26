import { useState } from 'react';
import type { MealEstimate, MealMoment } from '../types';
import CompareMealsModal from '../components/CompareMealsModal';
import ConfirmDialog from '../components/ConfirmDialog';
import MealCard from '../components/MealCard';
import MealLibraryModal from '../components/MealLibraryModal';
import { MOMENTS } from '../constants';
import Metric from '../components/Metric';
import SetIcon from '../components/SetIcon';
import LoadError from '../components/LoadError';
import { MOMENT_ICON } from '../components/momentIcons';
import { useActiveDay } from '../hooks/useActiveDay';
import { useMealGoals } from '../hooks/useMealGoals';
import { useMealPatterns } from '../hooks/useMealPatterns';
import { useMeals } from '../hooks/useMeals';
import { MIN_REPEATS, rankPatterns, type MealPattern } from '../utils/mealPatterns';
import { DAY_CUTOFF_HOUR, formatDayLabel, shiftLocalDate } from '../utils/date';

interface MealsViewProps {
    userId: string;
}

const momentForHour = (hour: number): MealMoment => {
    if (hour < DAY_CUTOFF_HOUR) return 'cena';
    if (hour < 10) return 'desayuno';
    if (hour < 15) return 'almuerzo';
    if (hour < 19) return 'merienda';
    return 'cena';
};

const currentTime = () => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

const MealsView: React.FC<MealsViewProps> = ({ userId }) => {
    const { day: today } = useActiveDay(userId);
    const [pickedDate, setPickedDate] = useState<string | null>(null);
    const date = pickedDate ?? today;
    const [description, setDescription] = useState('');
    const [moment, setMoment] = useState<MealMoment>(() => momentForHour(new Date().getHours()));
    const [time, setTime] = useState(currentTime);
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
    const [patternConfirm, setPatternConfirm] = useState<MealPattern | null>(null);
    const [comparing, setComparing] = useState(false);
    const [browsing, setBrowsing] = useState(false);
    const [editingGoals, setEditingGoals] = useState(false);
    const [kcalGoalInput, setKcalGoalInput] = useState('');
    const [proteinGoalInput, setProteinGoalInput] = useState('');

    const { meals, totals, addMeal, addKnownMeals, correctMeal, deleteMeal, loading, saving, estimateError, error, loadError, reload } =
        useMeals(userId, date);
    const [goalError, setGoalError] = useState('');
    const { goals, saveGoals, isProvisional } = useMealGoals(userId);
    const patterns = useMealPatterns(userId, meals.length);
    const suggestions = rankPatterns(
        patterns.filter((pattern) => pattern.count >= MIN_REPEATS),
        new Date().getHours() + new Date().getMinutes() / 60
    );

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

    const addFromPattern = async (pattern: MealPattern) => {
        await addMeal(
            { date, time: time || null, moment: pattern.moment, description: pattern.description },
            { kcal: pattern.kcal, proteinG: pattern.proteinG, items: [] }
        );
        setTime(isToday ? currentTime() : '');
    };

    const registerSelected = async (selected: MealPattern[], selectedMoment: MealMoment, selectedTime: string) =>
        addKnownMeals(
            selected.map((pattern) => ({
                input: { date, time: selectedTime || null, moment: selectedMoment, description: pattern.description },
                estimate: { kcal: pattern.kcal, proteinG: pattern.proteinG, items: [] }
            }))
        );

    const registerCompared = async (comparedDescription: string, estimate: MealEstimate) => {
        const saved = await addMeal({ date, time: time || null, moment, description: comparedDescription }, estimate);
        if (saved) setTime(isToday ? currentTime() : '');
        return saved;
    };

    const changeDate = (nextDate: string) => {
        setPickedDate(nextDate === today ? null : nextDate);
        setTime(nextDate === today ? currentTime() : '');
    };

    const startEditingGoals = () => {
        setKcalGoalInput(goals.kcal === null ? '' : String(goals.kcal));
        setProteinGoalInput(goals.proteinG === null ? '' : String(goals.proteinG));
        setEditingGoals(true);
    };

    const submitGoals = async () => {
        const toGoal = (input: string) => {
            const parsed = Number(input);
            return input.trim() !== '' && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
        };
        setGoalError('');
        const saved = await saveGoals({ kcal: toGoal(kcalGoalInput), proteinG: toGoal(proteinGoalInput) });
        if (!saved) return setGoalError('No se pudo guardar la meta. Intenta de nuevo.');
        setEditingGoals(false);
    };

    const canSubmit = description.trim().length > 0 && !saving;

    return (
        <div className="meals-grid">
            <div className="day-nav">
                <button onClick={() => changeDate(shiftLocalDate(date, -1))} aria-label="Día anterior">
                    ‹
                </button>
                <span className="day-nav__label">{formatDayLabel(date, today)}</span>
                <button onClick={() => changeDate(shiftLocalDate(date, 1))} disabled={isToday} aria-label="Día siguiente">
                    ›
                </button>
            </div>

            <section>
                <div className="day-summary">
                    <Metric kind="kcal" label="Calorías" value={totals.kcal} unit="kcal" goal={goals.kcal} />
                    <Metric kind="protein" label="Proteína" value={totals.proteinG} unit="g" goal={goals.proteinG} />
                </div>

                {goalError && (
                    <p className="notice notice--error" role="alert">
                        {goalError}
                    </p>
                )}
                {editingGoals ? (
                    <div className="goals-form">
                        <label>
                            <span>Calorías al día</span>
                            <input
                                className="field"
                                type="number"
                                inputMode="numeric"
                                value={kcalGoalInput}
                                onChange={(e) => setKcalGoalInput(e.target.value)}
                                placeholder="2700"
                                aria-label="Meta de calorías"
                            />
                        </label>
                        <label>
                            <span>Proteína al día (g)</span>
                            <input
                                className="field"
                                type="number"
                                inputMode="numeric"
                                value={proteinGoalInput}
                                onChange={(e) => setProteinGoalInput(e.target.value)}
                                placeholder="120"
                                aria-label="Meta de proteína en gramos"
                            />
                        </label>
                        <div className="goals-form__actions">
                            <button className="btn-main" onClick={submitGoals}>
                                Guardar meta
                            </button>
                            <button className="btn-text btn-text--muted" onClick={() => setEditingGoals(false)}>
                                Cancelar
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        {isProvisional && <p className="tile__hint">Estas metas son de ejemplo: define las tuyas.</p>}
                        <button className="btn-text" style={{ marginTop: 'var(--spacing-md)' }} onClick={startEditingGoals}>
                            {isProvisional ? 'Definir meta' : 'Cambiar meta'}
                        </button>
                    </>
                )}
            </section>

            <form onSubmit={handleSubmit} className="composer">
                <h3>¿Qué comiste?</h3>
                {patterns.length > 0 && (
                    <div className="patterns">
                        <div className="patterns__head">
                            {suggestions.length > 0 && <span className="patterns__label">Tus comidas de siempre</span>}
                            <button type="button" className="btn-text" onClick={() => setBrowsing(true)}>
                                Ver todas
                            </button>
                        </div>
                        <div className="patterns__list">
                            {suggestions.map((pattern) => (
                                <button key={pattern.key} type="button" disabled={saving} onClick={() => setPatternConfirm(pattern)}>
                                    <span className="patterns__text">{pattern.description}</span>
                                    <small>
                                        {pattern.kcal} kcal · {Math.round(pattern.proteinG)} g
                                    </small>
                                </button>
                            ))}
                        </div>
                    </div>
                )}
                <textarea
                    className="field"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ej: 2 huevos revueltos, 1 arepa con queso y café con leche"
                    rows={3}
                    aria-label="Qué comiste"
                    maxLength={600}
                />
                <div className="segmented" role="group" aria-label="Momento del día">
                    {MOMENTS.map((option) => (
                        <button key={option.id} type="button" aria-pressed={moment === option.id} onClick={() => setMoment(option.id)}>
                            {MOMENT_ICON[option.id] && <SetIcon name={MOMENT_ICON[option.id]!} size={20} />}
                            {option.label}
                        </button>
                    ))}
                </div>
                <div className="composer__row composer__row--stack">
                    <input className="field" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Hora" />
                    <button type="submit" disabled={!canSubmit} className="btn-main">
                        {saving ? 'Estimando...' : 'Registrar'}
                    </button>
                    <button type="button" className="btn-text" onClick={() => setComparing(true)}>
                        Comparar dos opciones
                    </button>
                </div>
                {estimateError && !error && (
                    <p className="notice notice--warn">{estimateError} La comida quedó guardada sin calorías: corrígelas a mano.</p>
                )}
                {error && <p className="notice notice--error">{error}</p>}
            </form>

            {loadError ? (
                <LoadError message={loadError} onRetry={reload} />
            ) : meals.length > 0 ? (
                <section className="rows">
                    <h2 className="rows__title">Comidas de {formatDayLabel(date, today).toLowerCase()}</h2>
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
                            <SetIcon name="sin-comidas" size={72} />
                            <h3>Aún no hay comidas {isToday ? 'hoy' : 'ese día'}.</h3>
                            <p>
                                Escribe lo que comiste, aunque sea aproximado. Las que repitas tres veces quedarán como atajos de un toque.
                            </p>
                        </>
                    )}
                </section>
            )}

            {browsing && (
                <MealLibraryModal
                    patterns={patterns}
                    initialMoment={moment}
                    initialTime={time}
                    saving={saving}
                    error={error}
                    onRegister={registerSelected}
                    onClose={() => setBrowsing(false)}
                />
            )}

            <CompareMealsModal
                open={comparing}
                onClose={() => setComparing(false)}
                onRegister={registerCompared}
                saving={saving}
                error={error}
            />

            <ConfirmDialog
                open={patternConfirm !== null}
                onClose={() => setPatternConfirm(null)}
                onConfirm={() => {
                    if (patternConfirm) void addFromPattern(patternConfirm);
                }}
                title="¿Agregar esta comida?"
                message={
                    patternConfirm
                        ? `${patternConfirm.description} · ${patternConfirm.kcal} kcal · ${Math.round(patternConfirm.proteinG)} g de proteína. Se guarda como ${MOMENTS.find((option) => option.id === patternConfirm.moment)?.label.toLowerCase()} de ${formatDayLabel(date, today).toLowerCase()}.`
                        : ''
                }
                confirmText="Agregar"
                cancelText="Cancelar"
            />

            <ConfirmDialog
                open={deleteConfirm !== null}
                onClose={() => setDeleteConfirm(null)}
                onConfirm={() => {
                    if (deleteConfirm) {
                        void deleteMeal(deleteConfirm);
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
