import { useState } from 'react';
import type { MealEstimate } from '../types';
import { useMealComparison, type ComparedMeal } from '../hooks/useMealComparison';
import Modal from './Modal';

interface CompareMealsModalProps {
    open: boolean;
    onClose: () => void;
    onRegister: (description: string, estimate: MealEstimate) => Promise<boolean>;
    saving: boolean;
    error: string | null;
}

const ratio = (estimate: MealEstimate) => (estimate.proteinG > 0 ? estimate.kcal / estimate.proteinG : Infinity);
const formatRatio = (value: number) => (Number.isFinite(value) ? value.toFixed(1).replace('.', ',') : '–');

const CompareMealsModal: React.FC<CompareMealsModalProps> = ({ open, onClose, onRegister, saving, error }) => {
    const [texts, setTexts] = useState(['', '']);
    const { options, loading, compare, clear } = useMealComparison();

    const canCompare = texts.every((text) => text.trim().length > 0) && !loading;

    const close = () => {
        clear();
        setTexts(['', '']);
        onClose();
    };

    const registerOption = async (option: ComparedMeal) => {
        if (!option.estimate) return;
        if (await onRegister(option.description, option.estimate)) close();
    };

    const ready = options && options.every((option) => option.estimate);
    const best = ready ? (ratio(options[0].estimate!) <= ratio(options[1].estimate!) ? 0 : 1) : -1;
    const moreProtein = ready ? (options[0].estimate!.proteinG >= options[1].estimate!.proteinG ? 0 : 1) : -1;
    const fewerKcal = ready ? (options[0].estimate!.kcal <= options[1].estimate!.kcal ? 0 : 1) : -1;

    return (
        <Modal open={open} onClose={close} maxWidth="620px">
            <div className="compare">
                <h2 className="compare__title">Comparar opciones</h2>
                <p className="compare__lead">Escribe dos comidas y mira cuál rinde más proteína por caloría. No se guarda nada.</p>

                {!options ? (
                    <>
                        <div className="compare__inputs">
                            {['Opción A', 'Opción B'].map((label, index) => (
                                <label key={label} className="compare__field">
                                    <span>{label}</span>
                                    <textarea
                                        className="field"
                                        rows={3}
                                        maxLength={600}
                                        value={texts[index]}
                                        onChange={(event) =>
                                            setTexts((prev) => prev.map((text, i) => (i === index ? event.target.value : text)))
                                        }
                                        placeholder="Ej: 150 g de pechuga y 100 g de arroz"
                                    />
                                </label>
                            ))}
                        </div>
                        <button className="btn-main" disabled={!canCompare} onClick={() => compare(texts)}>
                            {loading ? 'Calculando...' : 'Comparar'}
                        </button>
                    </>
                ) : (
                    <>
                        <div className="compare__results">
                            {options.map((option, index) => (
                                <section key={index} className={`compare__card${best === index ? ' compare__card--best' : ''}`}>
                                    <div className="compare__label">
                                        Opción {index === 0 ? 'A' : 'B'}
                                        {best === index && <span className="compare__badge">Mejor proteína por caloría</span>}
                                    </div>
                                    <p className="compare__text">{option.description}</p>
                                    {option.estimate ? (
                                        <>
                                            <div className="compare__nums">
                                                <div>
                                                    <strong>{option.estimate.kcal}</strong>
                                                    <small>kcal{ready && fewerKcal === index ? ' · menos' : ''}</small>
                                                </div>
                                                <div>
                                                    <strong>{Math.round(option.estimate.proteinG)}</strong>
                                                    <small>g prot.{ready && moreProtein === index ? ' · más' : ''}</small>
                                                </div>
                                            </div>
                                            <div className="compare__ratio">
                                                {formatRatio(ratio(option.estimate))} kcal por g de proteína
                                            </div>
                                            <button
                                                className="btn-main btn-main--soft"
                                                disabled={saving}
                                                onClick={() => registerOption(option)}
                                            >
                                                Registrar esta
                                            </button>
                                        </>
                                    ) : (
                                        <p className="notice notice--warn">No se pudo estimar esta opción.</p>
                                    )}
                                </section>
                            ))}
                        </div>
                        {error && <p className="notice notice--error">{error}</p>}
                        <button className="btn-text" onClick={clear}>
                            Cambiar opciones
                        </button>
                    </>
                )}
            </div>
        </Modal>
    );
};

export default CompareMealsModal;
