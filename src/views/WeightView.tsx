import { useState } from 'react';
import type { WeightLog } from '../types';
import ConfirmDialog from '../components/ConfirmDialog';
import SetIcon from '../components/SetIcon';
import { formatDayLabel } from '../utils/date';

interface WeightViewProps {
    logs: WeightLog[];
    newValue: string;
    onChange: (value: string) => void;
    onSubmit: () => void;
    onDelete: (id: string) => void;
    loading?: boolean;
}

const SPARKLINE_POINTS = 14;

const formatWeight = (value: number) => value.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const Sparkline: React.FC<{ values: number[] }> = ({ values }) => {
    if (values.length < 2) return null;
    const width = 300;
    const height = 72;
    const pad = 8;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const points = values.map((value, index) => {
        const x = pad + (index / (values.length - 1)) * (width - pad * 2);
        const y = pad + (1 - (value - min) / span) * (height - pad * 2);
        return [x, y] as const;
    });
    const last = points[points.length - 1];

    return (
        <svg className="sparkline" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="Tendencia de peso">
            <polyline points={points.map(([x, y]) => `${x},${y}`).join(' ')} vectorEffect="non-scaling-stroke" />
            <circle cx={last[0]} cy={last[1]} r="5" />
        </svg>
    );
};

const WeightView: React.FC<WeightViewProps> = ({ logs, newValue, onChange, onSubmit, onDelete, loading = false }) => {
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

    const latest = logs[0];
    const previous = logs[1];
    const delta = latest && previous ? Number((latest.weight - previous.weight).toFixed(1)) : null;
    const trend = delta === null || delta === 0 ? 'flat' : delta > 0 ? 'up' : 'down';
    const series = logs.slice(0, SPARKLINE_POINTS).map((log) => log.weight).reverse();

    return (
        <div className="weight-grid">
            <section>
                <div className="weight-hero__label">Último registro{latest ? ` · ${formatDayLabel(latest.date).toLowerCase()}` : ''}</div>
                {latest ? (
                    <>
                        <div className="weight-hero__value">{formatWeight(latest.weight)}<small>kg</small></div>
                        {delta !== null && (
                            <div className={`weight-hero__delta weight-hero__delta--${trend}`}>
                                {delta === 0 ? 'Igual que el registro anterior' : `${delta > 0 ? '+' : '−'}${formatWeight(Math.abs(delta))} kg frente al anterior`}
                            </div>
                        )}
                        <Sparkline values={series} />
                    </>
                ) : (
                    <div className="empty" style={{ borderTop: 'none', paddingTop: 0 }}>
                        <SetIcon name="sin-peso" size={72} />
                        <h3>Aún no hay peso registrado.</h3>
                        <p>Pésate al levantarte, en ayunas y con poca ropa. Con 7 a 14 días ya se ve la tendencia.</p>
                    </div>
                )}
            </section>

            <form
                className="weight-form"
                onSubmit={(event) => {
                    event.preventDefault();
                    onSubmit();
                }}
            >
                <h3>Registrar peso</h3>
                <div className="composer__row">
                    <input
                        className="field"
                        type="number"
                        step="0.1"
                        inputMode="decimal"
                        value={newValue}
                        onChange={(e) => onChange(e.target.value)}
                        placeholder="68,6"
                        aria-label="Peso en kilogramos"
                    />
                    <button type="submit" disabled={loading} className="btn-main">
                        {loading ? 'Guardando...' : 'Guardar'}
                    </button>
                </div>
            </form>

            {logs.length > 0 && (
                <section className="rows">
                    <h2 className="rows__title">Historial</h2>
                    <ul style={{ padding: 0 }}>
                        {logs.map((log) => (
                            <li key={log.id} className="row row--weight" style={{ listStyle: 'none' }}>
                                <span className="row__time" style={{ textTransform: 'capitalize' }}>{formatDayLabel(log.date)}</span>
                                <span className="row__kcal">{formatWeight(log.weight)} kg</span>
                                <button className="btn-text btn-text--muted" onClick={() => setDeleteConfirm(log.id)} disabled={loading}>Eliminar</button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <ConfirmDialog
                open={deleteConfirm !== null}
                onClose={() => setDeleteConfirm(null)}
                onConfirm={() => {
                    if (deleteConfirm) {
                        onDelete(deleteConfirm);
                    }
                }}
                title="Eliminar registro"
                message="¿Seguro que deseas eliminar este registro de peso?"
                confirmText="Eliminar"
                cancelText="Cancelar"
                danger={true}
            />
        </div>
    );
};

export default WeightView;
