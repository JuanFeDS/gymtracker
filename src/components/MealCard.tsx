import { useState } from 'react';
import type { Meal } from '../types';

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

const inputStyle: React.CSSProperties = {
    width: '100%',
    background: 'var(--surface-color)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-md)',
    padding: 'var(--spacing-sm)',
    color: 'var(--text-main)'
};

const ghostButtonStyle: React.CSSProperties = {
    padding: '0 var(--spacing-md)',
    height: '2rem',
    borderRadius: 'var(--radius-md)',
    background: 'transparent',
    border: '1px solid var(--border)',
    color: 'var(--text-muted)',
    fontSize: '0.8rem',
    cursor: 'pointer'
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
    const proteinValue = Number(proteinInput);
    const isValid =
        kcalInput !== '' && proteinInput !== '' &&
        Number.isFinite(kcalValue) && kcalValue >= 0 && kcalValue <= 10000 &&
        Number.isFinite(proteinValue) && proteinValue >= 0 && proteinValue <= 1000;

    const submitCorrection = async () => {
        if (!isValid) return;
        setSaving(true);
        const ok = await onCorrect(meal.id, { kcal: kcalValue, proteinG: proteinValue });
        setSaving(false);
        if (ok) setEditing(false);
    };

    const hasEstimate = meal.kcal !== null && meal.proteinG !== null;

    return (
        <div className="glass flex flex-col gap-sm" style={{ padding: 'var(--spacing-md)', borderRadius: 'var(--radius-md)' }}>
            <div className="flex justify-between items-center">
                <span style={{ fontWeight: 600 }}>
                    {MOMENT_LABEL[meal.moment]}
                    {meal.time && <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}> · {meal.time}</span>}
                </span>
                <span style={{ fontSize: '0.7rem', color: meal.isEstimated ? 'var(--text-muted)' : 'var(--accent)' }}>
                    {hasEstimate ? (meal.isEstimated ? 'Estimado' : 'Corregido') : 'Sin estimar'}
                </span>
            </div>

            <p style={{ fontSize: '0.9rem', margin: 0, whiteSpace: 'pre-wrap' }}>{meal.description}</p>

            {editing ? (
                <div className="flex flex-col gap-sm">
                    <div className="flex gap-sm">
                        <label className="flex flex-col" style={{ flex: 1, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            kcal
                            <input type="number" inputMode="numeric" value={kcalInput} onChange={(e) => setKcalInput(e.target.value)} style={inputStyle} />
                        </label>
                        <label className="flex flex-col" style={{ flex: 1, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            Proteína (g)
                            <input type="number" inputMode="decimal" value={proteinInput} onChange={(e) => setProteinInput(e.target.value)} style={inputStyle} />
                        </label>
                    </div>
                    <div className="flex gap-sm">
                        <button
                            onClick={submitCorrection}
                            disabled={!isValid || saving}
                            style={{
                                flex: 1,
                                height: '2.25rem',
                                borderRadius: 'var(--radius-md)',
                                background: isValid && !saving ? 'var(--primary)' : 'var(--border)',
                                color: isValid && !saving ? 'black' : 'var(--text-muted)',
                                fontWeight: 700
                            }}
                        >
                            {saving ? 'Guardando...' : 'Guardar corrección'}
                        </button>
                        <button onClick={() => setEditing(false)} style={ghostButtonStyle}>Cancelar</button>
                    </div>
                </div>
            ) : (
                <div className="flex justify-between items-center">
                    <span style={{ fontSize: '0.85rem', color: hasEstimate ? 'var(--text-main)' : 'var(--text-muted)' }}>
                        {hasEstimate ? `${meal.kcal} kcal · ${meal.proteinG} g proteína` : 'Sin calorías: corrígelas a mano'}
                    </span>
                    <div className="flex gap-sm">
                        <button onClick={startEditing} style={ghostButtonStyle}>Corregir</button>
                        <button onClick={() => onDelete(meal.id)} style={ghostButtonStyle}>Eliminar</button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MealCard;
