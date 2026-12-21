import { useState } from 'react';
import { generateDailyReport, type DailyReport } from '../services/reportService';
import Modal from './Modal';
import SetIcon from './SetIcon';

interface DailyReportModalProps {
    open: boolean;
    onClose: () => void;
    mode: 'close' | 'plan';
    day: string;
    report: DailyReport | null;
    goalKcal: number | null;
    goalProteinG: number | null;
    onGenerated: (report: DailyReport) => void;
}

const DailyReportModal: React.FC<DailyReportModalProps> = ({ open, onClose, mode, day, report, goalKcal, goalProteinG, onGenerated }) => {
    const [editing, setEditing] = useState(false);
    const [gymAvailable, setGymAvailable] = useState(true);
    const [note, setNote] = useState('');
    const [sleepHours, setSleepHours] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const showForm = mode === 'close' && (!report || editing);
    const isPlan = mode === 'plan';

    const submit = async () => {
        setLoading(true);
        setError(null);
        const parsedSleep = Number(sleepHours.replace(',', '.'));
        const result = await generateDailyReport({
            day,
            gymAvailable,
            note,
            sleepHours: Number.isFinite(parsedSleep) && parsedSleep > 0 ? parsedSleep : null,
            goalKcal,
            goalProteinG
        });
        setLoading(false);
        if (!result.success || !result.data) {
            setError(result.error ?? 'No se pudo generar el resumen.');
            return;
        }
        onGenerated(result.data);
        setEditing(false);
    };

    return (
        <Modal open={open} onClose={onClose} maxWidth="560px">
            <div className="report">
                <h2 className="report__title">{showForm ? 'Cerrar el día' : isPlan ? 'Tu plan de hoy' : 'Resumen del día'}</h2>

                {showForm ? (
                    <>
                        <p className="report__lead">Antes de generar el resumen, cuéntame cómo viene mañana.</p>
                        <div className="report__field">
                            <span>¿Podrás ir al gimnasio mañana?</span>
                            <div className="segmented" role="group" aria-label="Disponibilidad para el gimnasio">
                                <button type="button" aria-pressed={gymAvailable} onClick={() => setGymAvailable(true)}>Sí</button>
                                <button type="button" aria-pressed={!gymAvailable} onClick={() => setGymAvailable(false)}>No</button>
                            </div>
                        </div>
                        <label className="report__field">
                            <span>¿Algo que deba tener en cuenta? (opcional)</span>
                            <textarea className="field" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej: voy a la oficina y salgo tarde" />
                        </label>
                        <label className="report__field">
                            <span>Horas que dormiste anoche (opcional)</span>
                            <input className="field" type="number" inputMode="decimal" step="0.5" value={sleepHours} onChange={(e) => setSleepHours(e.target.value)} placeholder="6,5" />
                        </label>
                        {error && <p className="notice notice--error">{error}</p>}
                        <button className="btn-main" disabled={loading} onClick={submit}>{loading ? 'Generando...' : 'Generar resumen'}</button>
                    </>
                ) : report ? (
                    <>
                        {!isPlan && (
                            <>
                                <p className="report__text">{report.content.resumen}</p>
                                <p className="report__balance">{report.content.balance}</p>
                                {report.content.aciertos.length > 0 && (
                                    <ul className="report__wins">
                                        {report.content.aciertos.map((win) => <li key={win}>{win}</li>)}
                                    </ul>
                                )}
                            </>
                        )}
                        <h3 className="report__heading">{isPlan ? 'Qué hacer hoy' : 'Plan para mañana'}</h3>
                        <section className="report__plan">
                            <div className="report__block">
                                <SetIcon name="almuerzo" size={22} />
                                <div>
                                    <strong>Comida</strong>
                                    <ul>
                                        {report.content.plan_comida.map((item) => (
                                            <li key={item.momento + item.sugerencia}><b>{item.momento}:</b> {item.sugerencia}</li>
                                        ))}
                                    </ul>
                                </div>
                            </div>
                            <div className="report__block">
                                <SetIcon name="gym" size={22} />
                                <div><strong>Entrenamiento</strong><p>{report.content.plan_entrenamiento}</p></div>
                            </div>
                            <div className="report__block">
                                <SetIcon name="sueno" size={22} />
                                <div><strong>Descanso</strong><p>{report.content.plan_descanso}</p></div>
                            </div>
                        </section>
                        {!isPlan && <button className="btn-text" onClick={() => setEditing(true)}>Volver a generar</button>}
                    </>
                ) : null}
            </div>
        </Modal>
    );
};

export default DailyReportModal;
