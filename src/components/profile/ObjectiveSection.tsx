import LoadError from '../LoadError';
import Segmented from '../Segmented';
import { useHabitGoals } from '../../hooks/useHabitGoals';
import type { useObjective } from '../../hooks/useObjective';
import type { ActivityLevel, GoalType, Sex } from '../../services/goalService';
import { toInput } from '../../utils/number';

const GOAL_LABEL: Record<GoalType, string> = { subir: 'Subir', mantener: 'Mantener', bajar: 'Bajar' };
const GOAL_TYPES = Object.keys(GOAL_LABEL) as GoalType[];
const SEX_LABEL: Record<Sex, string> = { hombre: 'Hombre', mujer: 'Mujer' };
const SEXES = Object.keys(SEX_LABEL) as Sex[];
const PACES = [0.25, 0.5, 0.75];
const GYM_DAYS = [1, 2, 3, 4, 5, 6, 7];
const SLEEP_HOURS = [6, 6.5, 7, 7.5, 8, 8.5, 9];
const ACTIVITY: Array<{ id: ActivityLevel; label: string }> = [
    { id: 'sedentario', label: 'Sedentario' },
    { id: 'ligero', label: 'Ligero (1-3 días)' },
    { id: 'moderado', label: 'Moderado (3-5 días)' },
    { id: 'alto', label: 'Alto (6-7 días)' }
];
const comma = (value: number) => String(value).replace('.', ',');

interface ObjectiveSectionProps {
    userId: string;
    weightKg: number | null;
    goals: ReturnType<typeof useObjective>;
}

const ObjectiveSection: React.FC<ObjectiveSectionProps> = ({ userId, weightKg, goals }) => {
    const { objective, fields } = goals;
    const habits = useHabitGoals(userId, (text) => goals.setMessage({ text, isError: true }));

    return (
        <section className="tile tile--lime profile-objective">
            <h2 className="tile__title">Mi objetivo</h2>
            {goals.loadFailed && <LoadError message="No se pudo cargar tu objetivo." onRetry={goals.reload} />}
            <Segmented
                label="Objetivo de peso"
                options={GOAL_TYPES}
                value={objective.goalType}
                format={(type) => GOAL_LABEL[type]}
                onChange={(goalType) => goals.change({ goalType })}
            />

            {objective.goalType && (
                <>
                    <label className="pfield">
                        <span>Peso al que quieres llegar (kg){weightKg !== null ? ` · hoy ${toInput(weightKg)}` : ''}</span>
                        <input
                            className="field"
                            inputMode="decimal"
                            value={fields.target}
                            onChange={(e) => goals.type({ target: e.target.value })}
                            placeholder="72"
                        />
                    </label>

                    {objective.goalType !== 'mantener' && (
                        <div className="pfield">
                            <span>Ritmo por semana</span>
                            <Segmented
                                label="Ritmo semanal"
                                options={PACES}
                                value={objective.weeklyPaceKg}
                                format={(pace) => `${comma(pace)} kg`}
                                onChange={(weeklyPaceKg) => goals.change({ weeklyPaceKg })}
                            />
                        </div>
                    )}

                    <details className="profile-details">
                        <summary>Más datos para afinar (opcional)</summary>
                        <div className="profile-details__body">
                            <label className="pfield">
                                <span>Estatura (cm)</span>
                                <input
                                    className="field"
                                    inputMode="numeric"
                                    value={fields.height}
                                    onChange={(e) => goals.type({ height: e.target.value })}
                                    placeholder="175"
                                />
                            </label>
                            <label className="pfield">
                                <span>Año de nacimiento</span>
                                <input
                                    className="field"
                                    inputMode="numeric"
                                    value={fields.birth}
                                    onChange={(e) => goals.type({ birth: e.target.value })}
                                    placeholder="2002"
                                />
                            </label>
                            <div className="pfield">
                                <span>Sexo</span>
                                <Segmented
                                    label="Sexo"
                                    options={SEXES}
                                    value={objective.sex}
                                    format={(sex) => SEX_LABEL[sex]}
                                    onChange={(sex) => goals.change({ sex })}
                                />
                            </div>
                            <label className="pfield">
                                <span>Actividad física</span>
                                <select
                                    className="field"
                                    value={objective.activityLevel ?? ''}
                                    onChange={(e) => goals.change({ activityLevel: (e.target.value || null) as ActivityLevel | null })}
                                >
                                    <option value="">Sin indicar</option>
                                    {ACTIVITY.map((option) => (
                                        <option key={option.id} value={option.id}>
                                            {option.label}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>
                    </details>

                    <button className="btn-main" disabled={goals.calculating || weightKg === null} onClick={goals.calculate}>
                        {goals.calculating ? 'Calculando...' : 'Calcular mis metas'}
                    </button>
                    {weightKg === null && <p className="tile__hint">Registra tu peso primero para poder calcular.</p>}
                </>
            )}

            <div className="pfield profile-gym">
                <span>Meta de gimnasio: días por semana</span>
                <Segmented label="Días de gimnasio por semana" options={GYM_DAYS} value={habits.gymDays} onChange={habits.chooseGymDays} />
                <small>Se usa en el resumen de Entreno y en el plan del día siguiente.</small>
            </div>

            <div className="pfield profile-gym">
                <span>Meta de sueño: horas por noche</span>
                <Segmented
                    label="Horas de sueño por noche"
                    options={SLEEP_HOURS}
                    value={habits.sleepHours}
                    format={comma}
                    onChange={habits.chooseSleepHours}
                />
                <small>Se usa en la tarjeta de sueño del Hoy y en el plan de descanso.</small>
            </div>
        </section>
    );
};

export default ObjectiveSection;
