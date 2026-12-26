const formatNumber = (value: number) => Math.round(value).toLocaleString('es-CO');

interface MetricProps {
    kind: 'kcal' | 'protein';
    label: string;
    value: number;
    unit: string;
    goal: number | null;
}

const Metric: React.FC<MetricProps> = ({ kind, label, value, unit, goal }) => (
    <div className={`metric metric--${kind}`}>
        <div className="metric__label">{label}</div>
        <div className="metric__value">
            {formatNumber(value)}
            <small>{unit}</small>
        </div>
        {goal !== null && goal > 0 ? (
            <>
                <div className="metric__bar">
                    <span style={{ width: `${Math.min((value / goal) * 100, 100)}%` }} />
                </div>
                <div className="metric__goal">
                    de {formatNumber(goal)} {unit}
                </div>
            </>
        ) : (
            <div className="metric__goal">Sin meta todavía</div>
        )}
    </div>
);

export default Metric;
