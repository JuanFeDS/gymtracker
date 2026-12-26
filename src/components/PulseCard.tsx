import { useState } from 'react';
import { createPortal } from 'react-dom';
import Modal from './Modal';
import SetIcon from './SetIcon';
import LoadError from './LoadError';
import { useWellbeing } from '../hooks/useWellbeing';
import { DIMENSIONS } from '../constants';
import type { Dimension, WellbeingCheck } from '../types';
import { dayLetter, shiftLocalDate, toLocalDateString } from '../utils/date';

export type PulseRequest = { dimension: Dimension; promptId: string | null };

interface PulseCardProps {
    userId: string;
    today: string;
    request: PulseRequest | null;
    onRequestHandled: () => void;
}

const DAYS = 7;

const dayOf = (check: WellbeingCheck) => toLocalDateString(new Date(check.answeredAt));
const PulseCard: React.FC<PulseCardProps> = ({ userId, today, request, onRequestHandled }) => {
    const { checks, saving, loadFailed, save, reload } = useWellbeing(userId, today, DAYS);
    const [asking, setAsking] = useState<PulseRequest | null>(null);
    const [showWeek, setShowWeek] = useState(false);
    const [note, setNote] = useState('');
    const [error, setError] = useState('');

    const current = asking ?? request;
    const dimension = DIMENSIONS.find((item) => item.id === current?.dimension) ?? null;
    const lastToday = (id: Dimension) => checks.filter((check) => check.dimension === id && dayOf(check) === today).at(-1)?.value ?? null;
    const days = Array.from({ length: DAYS }, (_, index) => shiftLocalDate(today, index - (DAYS - 1)));
    const average = (id: Dimension, day: string) => {
        const values = checks.filter((check) => check.dimension === id && dayOf(check) === day).map((check) => check.value);
        return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
    };

    const close = () => {
        setAsking(null);
        setNote('');
        setError('');
        onRequestHandled();
    };

    const answer = async (value: number) => {
        if (!current || saving) return;
        setError('');
        const failure = await save({ dimension: current.dimension, value, note, promptId: current.promptId });
        if (failure) return setError(failure);
        close();
    };

    return (
        <section className="tile tile--surface pulse" aria-label="Pulso">
            <div className="pulse__head">
                <h2 className="pulse__title">¿Cómo vas?</h2>
                <button type="button" className="btn-text pulse__week" onClick={() => setShowWeek(true)}>
                    Ver semana
                </button>
            </div>
            {loadFailed && <LoadError message="No se pudieron cargar tus respuestas." onRetry={reload} />}
            <div className="pulse__grid">
                {DIMENSIONS.map((item) => {
                    const value = lastToday(item.id);
                    return (
                        <button
                            key={item.id}
                            type="button"
                            className={value ? 'pulse__chip is-done' : 'pulse__chip'}
                            onClick={() => setAsking({ dimension: item.id, promptId: null })}
                        >
                            <SetIcon name={item.icon} size={30} />
                            <span>{item.label}</span>
                            {value !== null && <b>{value}</b>}
                        </button>
                    );
                })}
            </div>

            {/* Portal: el transform de la tarjeta atraparía el position: fixed del modal */}
            {createPortal(
                <>
                    <Modal open={dimension !== null} onClose={close} maxWidth="420px">
                        {dimension && (
                            <div className="pulse-ask">
                                <SetIcon name={dimension.icon} size={64} />
                                <h2>{dimension.question}</h2>
                                <div className="pulse-ask__scale" role="group" aria-label={dimension.question}>
                                    {[1, 2, 3, 4, 5].map((value) => (
                                        <button key={value} type="button" disabled={saving} onClick={() => answer(value)}>
                                            {value}
                                        </button>
                                    ))}
                                </div>
                                <p className="pulse-ask__ends">
                                    <span>1 {dimension.low}</span>
                                    <span>5 {dimension.high}</span>
                                </p>
                                <input
                                    className="field"
                                    value={note}
                                    maxLength={300}
                                    onChange={(e) => setNote(e.target.value)}
                                    placeholder="Nota antes de tocar (opcional)"
                                    aria-label="Nota opcional"
                                />
                                {error && <p className="notice notice--error">{error}</p>}
                            </div>
                        )}
                    </Modal>

                    <Modal open={showWeek} onClose={() => setShowWeek(false)} maxWidth="460px">
                        <div className="pulse-week">
                            <h2>Tu semana</h2>
                            <table>
                                <thead>
                                    <tr>
                                        <th />
                                        {days.map((day) => (
                                            <th key={day}>{dayLetter(day)}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {DIMENSIONS.map((item) => (
                                        <tr key={item.id}>
                                            <th scope="row">{item.label}</th>
                                            {days.map((day) => {
                                                const value = average(item.id, day);
                                                return (
                                                    <td key={day}>
                                                        <span data-level={value ?? 0}>{value ?? ''}</span>
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Modal>
                </>,
                document.body
            )}
        </section>
    );
};

export default PulseCard;
