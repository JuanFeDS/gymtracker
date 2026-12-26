import SetIcon from '../SetIcon';
import Segmented from '../Segmented';
import type { WorkoutSet } from '../../services/workoutService';
import { toDisplay, type Draft, type Unit } from '../../utils/workout';

const RIR_OPTIONS = [0, 1, 2, 3, 4];

interface ExerciseCardProps {
    name: string;
    icon: string;
    sets: WorkoutSet[];
    draft: Draft;
    unit: Unit;
    saving: boolean;
    onDraft: (changes: Partial<Draft>) => void;
    onSave: () => void;
    onRemove: (set: WorkoutSet) => void;
}

const ExerciseCard: React.FC<ExerciseCardProps> = ({ name, icon, sets, draft, unit, saving, onDraft, onSave, onRemove }) => (
    <section className="tile tile--surface wk-exercise">
        <h2 className="wk-exercise__name">
            <SetIcon name={icon} size={44} />
            {name}
        </h2>
        {sets.length > 0 && (
            <ul className="wk-sets">
                {sets.map((set, index) => (
                    <li key={set.id}>
                        <span className="wk-sets__n">{index + 1}</span>
                        <span className="wk-sets__main">
                            {toDisplay(set.weightKg, unit)} {unit} × {set.reps}
                        </span>
                        <span className="wk-sets__rir">{set.pending ? 'sin enviar' : set.rir !== null ? `RIR ${set.rir}` : ''}</span>
                        <button className="btn-text btn-text--muted" aria-label="Borrar serie" onClick={() => onRemove(set)}>
                            ✕
                        </button>
                    </li>
                ))}
            </ul>
        )}
        <div className="wk-form">
            <label className="pfield">
                <span>Peso ({unit})</span>
                <input
                    className="field"
                    inputMode="decimal"
                    value={draft.weight}
                    onChange={(e) => onDraft({ weight: e.target.value })}
                    placeholder="0"
                />
            </label>
            <label className="pfield">
                <span>Repeticiones</span>
                <input
                    className="field"
                    inputMode="numeric"
                    value={draft.reps}
                    onChange={(e) => onDraft({ reps: e.target.value })}
                    placeholder="0"
                />
            </label>
        </div>
        <div className="pfield">
            <span>RIR, reps que te sobraron (opcional)</span>
            <Segmented
                label="RIR"
                options={RIR_OPTIONS}
                value={draft.rir}
                format={(value) => (value === 4 ? '4+' : value)}
                onChange={(value) => onDraft({ rir: draft.rir === value ? null : value })}
            />
        </div>
        <button className="btn-main" disabled={saving} onClick={onSave}>
            Guardar serie {sets.length + 1}
        </button>
    </section>
);

export default ExerciseCard;
