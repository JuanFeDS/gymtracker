import { useState } from 'react';
import SetIcon from '../SetIcon';
import { MUSCLE_GROUPS, muscleIconName } from '../muscleIcons';
import type { ExerciseOption } from '../../services/workoutService';

interface ExercisePickerProps {
    catalog: ExerciseOption[];
    sex: string | null;
    onPick: (exerciseId: string) => void;
    onCreate: (name: string, muscleGroup: string) => void;
    onClose: () => void;
}

const ExercisePicker: React.FC<ExercisePickerProps> = ({ catalog, sex, onPick, onCreate, onClose }) => {
    const [query, setQuery] = useState('');
    const [newGroup, setNewGroup] = useState('');
    const search = query.trim().toLowerCase();
    const filtered = catalog.filter((exercise) => exercise.name.toLowerCase().includes(search));
    const canCreate = search.length >= 2 && !catalog.some((exercise) => exercise.name.toLowerCase() === search);

    return (
        <div className="wk-picker" role="dialog" aria-label="Elegir ejercicio">
            <div className="wk-picker__bar">
                <input
                    className="field"
                    autoFocus
                    maxLength={120}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Busca o crea un ejercicio"
                />
                <button className="btn-text" onClick={onClose}>
                    Cerrar
                </button>
            </div>
            <ul className="wk-picker__list">
                {canCreate && (
                    <li className="wk-picker__create">
                        <label className="pfield">
                            <span>Grupo muscular de «{query.trim()}»</span>
                            <div className="wk-picker__group">
                                <SetIcon name={muscleIconName(newGroup, sex)} size={40} />
                                <select className="field" value={newGroup} onChange={(e) => setNewGroup(e.target.value)}>
                                    <option value="">Elige el grupo</option>
                                    {MUSCLE_GROUPS.map((group) => (
                                        <option key={group} value={group}>
                                            {group}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </label>
                        <button className="btn-main" disabled={!newGroup} onClick={() => onCreate(query, newGroup)}>
                            + Crear y añadir
                        </button>
                    </li>
                )}
                {filtered.map((exercise) => (
                    <li key={exercise.id}>
                        <button onClick={() => onPick(exercise.id)}>
                            <SetIcon name={muscleIconName(exercise.muscleGroup, sex)} size={40} />
                            <strong>{exercise.name}</strong>
                            {exercise.muscleGroup && <span>{exercise.muscleGroup}</span>}
                        </button>
                    </li>
                ))}
                {filtered.length === 0 && !canCreate && <li className="tile__hint">Sin resultados.</li>}
            </ul>
        </div>
    );
};

export default ExercisePicker;
