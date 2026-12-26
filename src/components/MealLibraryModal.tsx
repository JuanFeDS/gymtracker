import { useState } from 'react';
import { MOMENTS } from '../constants';
import type { MealMoment } from '../types';
import { normalizeMealText, type MealPattern } from '../utils/mealPatterns';
import Modal from './Modal';

interface MealLibraryModalProps {
    patterns: MealPattern[];
    initialMoment: MealMoment;
    initialTime: string;
    saving: boolean;
    error: string | null;
    onRegister: (selected: MealPattern[], moment: MealMoment, time: string) => Promise<boolean>;
    onClose: () => void;
}

// Se monta solo mientras está abierta: cada vez empieza sin selección.
const MealLibraryModal: React.FC<MealLibraryModalProps> = ({
    patterns,
    initialMoment,
    initialTime,
    saving,
    error,
    onRegister,
    onClose
}) => {
    const [search, setSearch] = useState('');
    const [keys, setKeys] = useState<string[]>([]);
    const [moment, setMoment] = useState(initialMoment);
    const [time, setTime] = useState(initialTime);

    const query = normalizeMealText(search);
    const visible = patterns.filter((pattern) => pattern.key.includes(query)).sort((a, b) => b.count - a.count);
    const selected = patterns.filter((pattern) => keys.includes(pattern.key));
    const kcal = selected.reduce((sum, pattern) => sum + pattern.kcal, 0);

    const toggle = (key: string) => setKeys((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]));

    const register = async () => {
        if (await onRegister(selected, moment, time)) onClose();
    };

    return (
        <Modal open onClose={onClose} title="Tus comidas" maxWidth="520px">
            <div className="library">
                <input
                    className="field"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar"
                    aria-label="Buscar en tus comidas"
                />
                {visible.length > 0 ? (
                    <ul className="library__list">
                        {visible.map((pattern) => (
                            <li key={pattern.key}>
                                <label>
                                    <input type="checkbox" checked={keys.includes(pattern.key)} onChange={() => toggle(pattern.key)} />
                                    <span>
                                        {pattern.description}
                                        <small>
                                            {pattern.kcal} kcal · {Math.round(pattern.proteinG)} g ·{' '}
                                            {pattern.count === 1 ? '1 vez' : `${pattern.count} veces`}
                                        </small>
                                    </span>
                                </label>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="library__empty">No hay comidas con ese texto.</p>
                )}
                <div className="segmented" role="group" aria-label="Momento del día">
                    {MOMENTS.map((option) => (
                        <button key={option.id} type="button" aria-pressed={moment === option.id} onClick={() => setMoment(option.id)}>
                            {option.label}
                        </button>
                    ))}
                </div>
                <input className="field" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Hora" />
                {error && <p className="notice notice--error">{error}</p>}
                <button type="button" className="btn-main" disabled={selected.length === 0 || saving} onClick={() => void register()}>
                    {selected.length === 0
                        ? 'Elige qué comiste'
                        : `Agregar ${selected.length} ${selected.length === 1 ? 'comida' : 'comidas'} · ${kcal} kcal`}
                </button>
            </div>
        </Modal>
    );
};

export default MealLibraryModal;
