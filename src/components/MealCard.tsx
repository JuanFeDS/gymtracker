import { useState } from 'react';
import type { Meal } from '../types';
import SetIcon from './SetIcon';
import { MOMENT_ICON } from './momentIcons';

interface MealCardProps {
    meal: Meal;
    onCorrect: (mealId: string, correction: { kcal: number; proteinG: number }) => Promise<boolean>;
    onDelete: (mealId: string) => void;
}

const MOMENT_LABEL: Record<Meal['moment'], string> = {
    desayuno: 'Desayuno',
    almuerzo: 'Almuerzo',
    merienda: 'Merienda',
    cena: 'Cena',
    otro: 'Otro'
};

const MealCard: React.FC<MealCardProps> = ({ meal, onCorrect, onDelete }) => {
    const [editing, setEditing] = useState(false);
    const [kcalInput, setKcalInput] = useState('');
    const [proteinInput, setProteinInput] = useState('');
    const [saving, setSaving] = useState(false);

    const startEditing = () => {
        setKcalInput(meal.kcal === null ? '' : String(meal.kcal));
        setProteinInput(meal.proteinG === null ? '' : String(meal.proteinG));
        setEditing(true);
    };

    const kcalValue = Number(kcalInput);
    const proteinValue = Number(proteinInput.replace(',', '.'));
    const isValid =
        kcalInput !== '' &&
        proteinInput !== '' &&
        Number.isFinite(kcalValue) &&
        kcalValue >= 0 &&
        kcalValue <= 10000 &&
        Number.isFinite(proteinValue) &&
        proteinValue >= 0 &&
        proteinValue <= 1000;

    const submitCorrection = async () => {
        if (!isValid) return;
        setSaving(true);
        const ok = await onCorrect(meal.id, { kcal: kcalValue, proteinG: proteinValue });
        setSaving(false);
        if (ok) setEditing(false);
    };

    const hasEstimate = meal.kcal !== null && meal.proteinG !== null;
    const status = hasEstimate ? (meal.isEstimated ? 'estimado' : 'corregido') : 'sin estimar';

    return (
        <li className="row" style={{ listStyle: 'none' }}>
            <span className="row__time">{meal.time}</span>
            <div>
                <span className="row__moment">
                    {MOMENT_ICON[meal.moment] && <SetIcon name={MOMENT_ICON[meal.moment]!} size={18} />}
                    {MOMENT_LABEL[meal.moment]} · {status}
                </span>
                <p className="row__text">{meal.description}</p>
            </div>
            <div className="row__nums">
                {hasEstimate ? (
                    <>
                        <div className="row__kcal">
                            {meal.kcal} <small style={{ fontSize: '0.7rem' }}>kcal</small>
                        </div>
                        <div className="row__protein">{meal.proteinG} g prot.</div>
                    </>
                ) : (
                    <span className="row__none">Sin calorías</span>
                )}
            </div>

            {editing ? (
                <div className="row__edit">
                    <div className="pair">
                        <label>
                            kcal
                            <input
                                className="field"
                                type="number"
                                inputMode="numeric"
                                value={kcalInput}
                                onChange={(e) => setKcalInput(e.target.value)}
                            />
                        </label>
                        <label>
                            Proteína (g)
                            <input
                                className="field"
                                type="number"
                                inputMode="decimal"
                                step="0.1"
                                value={proteinInput}
                                onChange={(e) => setProteinInput(e.target.value)}
                            />
                        </label>
                    </div>
                    <div className="row__actions">
                        <button className="btn-text" onClick={submitCorrection} disabled={!isValid || saving}>
                            {saving ? 'Guardando...' : 'Guardar corrección'}
                        </button>
                        <button className="btn-text btn-text--muted" onClick={() => setEditing(false)}>
                            Cancelar
                        </button>
                    </div>
                </div>
            ) : (
                <div className="row__actions">
                    <button className="btn-text" onClick={startEditing}>
                        Corregir
                    </button>
                    <button className="btn-text btn-text--muted" onClick={() => onDelete(meal.id)}>
                        Eliminar
                    </button>
                </div>
            )}
        </li>
    );
};

export default MealCard;
