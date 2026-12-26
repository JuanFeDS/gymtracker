import { useMemo, useState } from 'react';
import SetIcon from '../components/SetIcon';
import Segmented from '../components/Segmented';
import ConfirmDialog from '../components/ConfirmDialog';
import WorkoutSummary from '../components/WorkoutSummary';
import LoadError from '../components/LoadError';
import ExerciseCard from '../components/workout/ExerciseCard';
import ExercisePicker from '../components/workout/ExercisePicker';
import WorkoutHistory from '../components/workout/WorkoutHistory';
import { muscleIconName } from '../components/muscleIcons';
import { useWorkout } from '../hooks/useWorkout';
import { useSex } from '../hooks/useSex';
import { formatClock, formatVolume, toDisplay, volumeOf, type Unit } from '../utils/workout';

interface WorkoutViewProps {
    userId: string;
    onNotify: (message: string, type: 'success' | 'error') => void;
}

const REST_OPTIONS = [60, 90, 120, 180];
const UNITS: Unit[] = ['kg', 'lb'];

const WorkoutView: React.FC<WorkoutViewProps> = ({ userId, onNotify }) => {
    const workout = useWorkout(userId, onNotify);
    const { active, catalog, history, timer, unit } = workout;
    const [picking, setPicking] = useState(false);
    const sex = useSex(userId);
    const [confirmFinish, setConfirmFinish] = useState(false);

    const names = useMemo(() => new Map(catalog.map((exercise) => [exercise.id, exercise.name])), [catalog]);
    const icons = useMemo(
        () => new Map(catalog.map((exercise) => [exercise.id, muscleIconName(exercise.muscleGroup, sex)])),
        [catalog, sex]
    );
    const nameOf = (exerciseId: string) => names.get(exerciseId) ?? 'Ejercicio';
    const iconOf = (exerciseId: string) => icons.get(exerciseId) ?? 'mancuerna';

    if (workout.loading) return <p className="tile__hint">Cargando...</p>;
    if (workout.loadFailed) return <LoadError message="No se pudo cargar tu entreno." onRetry={workout.retry} />;

    const restLeft = timer.restLeft;
    const elapsed = active ? Math.floor((timer.now - new Date(active.startedAt).getTime()) / 1000) : 0;

    return (
        <div className="wk">
            {workout.rejected.length > 0 && (
                <section className="tile" role="alert">
                    <h2 className="tile__title">Series que no se pudieron guardar</h2>
                    <p>
                        {workout.rejected
                            .map((set) => `${nameOf(set.exerciseId)}: ${set.reps} × ${toDisplay(set.weightKg, unit)} ${unit}`)
                            .join(' · ')}
                    </p>
                    <button type="button" className="btn-text" onClick={workout.discardRejected}>
                        Descartarlas
                    </button>
                </section>
            )}
            {active ? (
                <>
                    <section className="tile tile--ink wk-head">
                        <div className="wk-head__stats">
                            <div>
                                <strong>{formatClock(elapsed)}</strong>
                                <span>tiempo</span>
                            </div>
                            <div>
                                <strong>{active.sets.length}</strong>
                                <span>series</span>
                            </div>
                            <div>
                                <strong>{formatVolume(volumeOf(active.sets))}</strong>
                                <span>volumen</span>
                            </div>
                        </div>
                        <div className="wk-head__row">
                            <Segmented
                                className="wk-unit"
                                label="Unidad de peso"
                                options={UNITS}
                                value={unit}
                                onChange={workout.changeUnit}
                            />
                            <button className="btn-main btn-main--accent" disabled={workout.busy} onClick={() => setConfirmFinish(true)}>
                                Terminar
                            </button>
                        </div>
                    </section>

                    {restLeft !== null && (
                        <section className={restLeft > 0 ? 'wk-rest' : 'wk-rest wk-rest--done'} role="timer">
                            <SetIcon name="cronometro" size={36} />
                            <div>
                                <strong>{restLeft > 0 ? formatClock(restLeft) : '¡A la siguiente serie!'}</strong>
                                <span>{restLeft > 0 ? 'descanso' : 'descanso terminado'}</span>
                            </div>
                            <button className="btn-text" onClick={timer.stopRest}>
                                {restLeft > 0 ? 'Saltar' : 'Cerrar'}
                            </button>
                        </section>
                    )}

                    {workout.exerciseIds.map((exerciseId) => (
                        <ExerciseCard
                            key={exerciseId}
                            name={nameOf(exerciseId)}
                            icon={iconOf(exerciseId)}
                            sets={workout.setsOf(exerciseId)}
                            draft={workout.draftFor(exerciseId)}
                            unit={unit}
                            saving={workout.saving}
                            onDraft={(changes) => workout.patchDraft(exerciseId, changes)}
                            onSave={() => workout.saveSet(exerciseId)}
                            onRemove={workout.removeSet}
                        />
                    ))}

                    <button className="btn-main btn-main--soft wk-add" onClick={() => setPicking(true)}>
                        + Añadir ejercicio
                    </button>

                    <div className="pfield wk-restpick">
                        <span>Descanso entre series</span>
                        <Segmented
                            label="Descanso"
                            options={REST_OPTIONS}
                            value={timer.restSeconds}
                            onChange={timer.changeRest}
                            format={formatClock}
                        />
                    </div>
                </>
            ) : (
                <section className="tile tile--lime wk-start">
                    <SetIcon name={history.length > 0 ? 'mancuerna' : 'sin-series'} size={72} />
                    <h2 className="tile__title">{history.length > 0 ? '¿Listo para entrenar?' : 'Aún no hay series'}</h2>
                    <p>Empieza el entreno y ve anotando cada serie. El descanso arranca solo.</p>
                    <button className="btn-main" disabled={workout.busy} onClick={workout.begin}>
                        Empezar entreno
                    </button>
                </section>
            )}

            {!active && <WorkoutSummary workouts={workout.recent} goal={workout.gymGoal} onChangeGoal={workout.changeGoal} />}

            {!active && history.length > 0 && <WorkoutHistory workouts={history} unit={unit} nameOf={nameOf} iconOf={iconOf} />}

            {picking && (
                <ExercisePicker
                    catalog={catalog}
                    sex={sex}
                    onClose={() => setPicking(false)}
                    onPick={(exerciseId) => {
                        setPicking(false);
                        void workout.addExercise(exerciseId);
                    }}
                    onCreate={(name, muscleGroup) => void workout.createAndAdd(name, muscleGroup, () => setPicking(false))}
                />
            )}

            <ConfirmDialog
                open={confirmFinish}
                onClose={() => setConfirmFinish(false)}
                onConfirm={() => {
                    setConfirmFinish(false);
                    void workout.finish();
                }}
                title="¿Terminar el entreno?"
                message={
                    active && active.sets.length === 0
                        ? 'No tiene series, así que se descartará.'
                        : 'Se guarda con la duración y el volumen de hoy.'
                }
                confirmText="Terminar"
                cancelText="Seguir"
            />
        </div>
    );
};

export default WorkoutView;
