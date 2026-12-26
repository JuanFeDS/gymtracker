interface RingsProps {
    kcal: number;
    kcalGoal: number | null;
    proteinG: number;
    proteinGoal: number | null;
}

const OUTER_RADIUS = 80;
const INNER_RADIUS = 56;

const percent = (value: number, goal: number | null) => (goal && goal > 0 ? Math.min((value / goal) * 100, 100) : 0);
const rawPercent = (value: number, goal: number | null) => (goal && goal > 0 ? Math.round((value / goal) * 100) : null);
const formatNumber = (value: number) => Math.round(value).toLocaleString('es-CO');

const Ring: React.FC<{ radius: number; pct: number; className: string }> = ({ radius, pct, className }) => (
    <>
        <circle cx="100" cy="100" r={radius} className="ring__track" />
        <circle
            cx="100"
            cy="100"
            r={radius}
            pathLength={100}
            className={`ring__fill ${className}`}
            style={{ strokeDasharray: `${pct} 100` }}
        />
    </>
);

const Rings: React.FC<RingsProps> = ({ kcal, kcalGoal, proteinG, proteinGoal }) => (
    <div className="rings">
        <div className="rings__chart">
            <svg viewBox="0 0 200 200" role="img" aria-label="Calorías y proteína de hoy">
                <g transform="rotate(-90 100 100)">
                    <Ring radius={OUTER_RADIUS} pct={percent(kcal, kcalGoal)} className="ring__fill--kcal" />
                    <Ring radius={INNER_RADIUS} pct={percent(proteinG, proteinGoal)} className="ring__fill--protein" />
                </g>
            </svg>
            <div className="rings__center">
                <div className="rings__pct rings__pct--kcal">
                    <strong>
                        {rawPercent(kcal, kcalGoal) ?? '–'}
                        <small>%</small>
                    </strong>
                    <span>kcal</span>
                </div>
                <div className="rings__pct rings__pct--protein">
                    <strong>
                        {rawPercent(proteinG, proteinGoal) ?? '–'}
                        <small>%</small>
                    </strong>
                    <span>prot.</span>
                </div>
            </div>
        </div>
        <ul className="rings__legend">
            <li>
                <span className="rings__dot rings__dot--kcal" />
                <div>
                    <div className="rings__label">Calorías</div>
                    <div className="rings__value">
                        {formatNumber(kcal)}
                        {kcalGoal ? <small> / {formatNumber(kcalGoal)}</small> : null}
                    </div>
                </div>
            </li>
            <li>
                <span className="rings__dot rings__dot--protein" />
                <div>
                    <div className="rings__label">Proteína</div>
                    <div className="rings__value">
                        {formatNumber(proteinG)} g{proteinGoal ? <small> / {formatNumber(proteinGoal)}</small> : null}
                    </div>
                </div>
            </li>
        </ul>
    </div>
);

export default Rings;
