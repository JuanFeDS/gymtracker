import { useState } from 'react';
import type { WeightLog } from '../types';
import ConfirmDialog from '../components/ConfirmDialog';
import SetIcon from '../components/SetIcon';
import LoadError from '../components/LoadError';
import { formatDayLabel } from '../utils/date';

interface WeightViewProps {
    logs: WeightLog[];
    newValue: string;
    onChange: (value: string) => void;
    onSubmit: () => void;
    onDelete: (id: string) => void;
    loading?: boolean;
    fetching?: boolean;
    loadError?: string | null;
    onRetry: () => void;
}

const CHART_POINTS = 30;

const formatWeight = (value: number) => value.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const shortDate = (dateString: string) => {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }).replace('.', '');
};

const WeightChart: React.FC<{ points: Array<{ date: string; weight: number }> }> = ({ points }) => {
    if (points.length < 2) return null;
    const width = 320;
    const height = 190;
    const padX = 14;
    const top = 34;
    const bottom = 30;
    const values = points.map((point) => point.weight);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const margin = Math.max((max - min) * 0.25, 0.3);
    const low = min - margin;
    const high = max + margin;
    const xFor = (index: number) => padX + (index / (points.length - 1)) * (width - padX * 2);
    const yFor = (value: number) => top + (1 - (value - low) / (high - low)) * (height - top - bottom);
    const coords = points.map((point, index) => [xFor(index), yFor(point.weight)] as const);

    let line = `M ${coords[0][0]} ${coords[0][1]}`;
    for (let index = 1; index < coords.length; index += 1) {
        const [prevX, prevY] = coords[index - 1];
        const [x, y] = coords[index];
        const midX = (prevX + x) / 2;
        line += ` C ${midX} ${prevY}, ${midX} ${y}, ${x} ${y}`;
    }
    const baseline = height - bottom;
    const area = `${line} L ${coords[coords.length - 1][0]} ${baseline} L ${coords[0][0]} ${baseline} Z`;
    const [lastX, lastY] = coords[coords.length - 1];
    const labelX = Math.min(Math.max(lastX, 36), width - 36);
    const gridValues = [high - margin * 0.4, (high + low) / 2, low + margin * 0.4];

    return (
        <svg className="weight-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Tendencia de peso">
            <defs>
                <linearGradient id="weight-area" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#0e2a1d" stopOpacity="0.38" />
                    <stop offset="100%" stopColor="#0e2a1d" stopOpacity="0" />
                </linearGradient>
            </defs>
            {gridValues.map((value) => (
                <g key={value}>
                    <line x1={padX} x2={width - padX} y1={yFor(value)} y2={yFor(value)} className="weight-chart__grid" />
                    <text x={width - padX} y={yFor(value) - 4} textAnchor="end" className="weight-chart__axis">
                        {formatWeight(value)}
                    </text>
                </g>
            ))}
            <path d={area} fill="url(#weight-area)" />
            <path d={line} pathLength={1} className="weight-chart__line" />
            {coords.slice(0, -1).map(([x, y], index) => (
                <circle key={points[index].date + index} cx={x} cy={y} r="3.5" className="weight-chart__dot" />
            ))}
            <line x1={lastX} x2={lastX} y1={lastY} y2={baseline} className="weight-chart__drop" />
            <circle cx={lastX} cy={lastY} r="7.5" className="weight-chart__last" />
            <g transform={`translate(${labelX} ${lastY - 14})`}>
                <rect x="-27" y="-17" width="54" height="22" rx="11" className="weight-chart__bubble" />
                <text y="-2" textAnchor="middle" className="weight-chart__bubble-text">
                    {formatWeight(points[points.length - 1].weight)}
                </text>
            </g>
            <text x={padX} y={height - 8} className="weight-chart__date">
                {shortDate(points[0].date)}
            </text>
            <text x={width - padX} y={height - 8} textAnchor="end" className="weight-chart__date">
                {shortDate(points[points.length - 1].date)}
            </text>
        </svg>
    );
};

const WeightView: React.FC<WeightViewProps> = ({
    logs,
    newValue,
    onChange,
    onSubmit,
    onDelete,
    loading = false,
    fetching = false,
    loadError = null,
    onRetry
}) => {
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

    const latest = logs[0];
    const previous = logs[1];
    const delta = latest && previous ? Number((latest.weight - previous.weight).toFixed(1)) : null;
    const trend = delta === null || delta === 0 ? 'flat' : delta > 0 ? 'up' : 'down';
    const series = logs
        .slice(0, CHART_POINTS)
        .map((log) => ({ date: log.date, weight: log.weight }))
        .reverse();

    return (
        <div className="weight-grid">
            <section className="tile tile--lime weight-hero">
                <div className="weight-hero__label">Último registro{latest ? ` · ${formatDayLabel(latest.date).toLowerCase()}` : ''}</div>
                {loadError ? (
                    <LoadError message={loadError} onRetry={onRetry} />
                ) : fetching ? (
                    <p className="tile__hint">Cargando...</p>
                ) : latest ? (
                    <>
                        <div className="weight-hero__value">
                            {formatWeight(latest.weight)}
                            <small>kg</small>
                        </div>
                        {delta !== null && (
                            <div className={`weight-hero__delta weight-hero__delta--${trend}`}>
                                {delta === 0
                                    ? 'Igual que el registro anterior'
                                    : `${delta > 0 ? '+' : '−'}${formatWeight(Math.abs(delta))} kg frente al anterior`}
                            </div>
                        )}
                        <WeightChart points={series} />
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
                        type="text"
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
                                <span className="row__time" style={{ textTransform: 'capitalize' }}>
                                    {formatDayLabel(log.date)}
                                </span>
                                <span className="row__kcal">{formatWeight(log.weight)} kg</span>
                                <button className="btn-text btn-text--muted" onClick={() => setDeleteConfirm(log.id)} disabled={loading}>
                                    Eliminar
                                </button>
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
