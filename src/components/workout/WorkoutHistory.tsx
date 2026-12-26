import SetIcon from '../SetIcon';
import type { Workout } from '../../services/workoutService';
import { exerciseIdsOf, formatVolume, toDisplay, volumeOf, type Unit } from '../../utils/workout';

interface WorkoutHistoryProps {
    workouts: Workout[];
    unit: Unit;
    nameOf: (exerciseId: string) => string;
    iconOf: (exerciseId: string) => string;
}

const dayLabel = (iso: string) =>
    new Date(iso).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');
const minutesOf = (workout: Workout) =>
    workout.endedAt ? Math.max(1, Math.round((new Date(workout.endedAt).getTime() - new Date(workout.startedAt).getTime()) / 60000)) : 0;

const WorkoutHistory: React.FC<WorkoutHistoryProps> = ({ workouts, unit, nameOf, iconOf }) => (
    <section className="rows wk-history">
        <h2 className="rows__title">Entrenos recientes</h2>
        {workouts.map((workout) => (
            <details key={workout.id} className="wk-past">
                <summary>
                    <span className="wk-past__day">{dayLabel(workout.startedAt)}</span>
                    <span className="wk-past__meta">
                        {workout.sets.length} series · {formatVolume(volumeOf(workout.sets))} · {minutesOf(workout)} min
                    </span>
                </summary>
                {exerciseIdsOf(workout.sets).map((id) => (
                    <div key={id} className="wk-past__ex">
                        <SetIcon name={iconOf(id)} size={36} />
                        <div>
                            <strong>{nameOf(id)}</strong>
                            <span>
                                {workout.sets
                                    .filter((set) => set.exerciseId === id)
                                    .map((set) => `${toDisplay(set.weightKg, unit)}×${set.reps}`)
                                    .join(' · ')}
                            </span>
                        </div>
                    </div>
                ))}
            </details>
        ))}
    </section>
);

export default WorkoutHistory;
