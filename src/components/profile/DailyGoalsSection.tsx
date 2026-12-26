import type { useObjective } from '../../hooks/useObjective';

const DailyGoalsSection: React.FC<{ goals: ReturnType<typeof useObjective> }> = ({ goals }) => (
    <section className="tile tile--ink goals-tile">
        <h2 className="tile__title">Mis metas diarias</h2>
        <div className="goals-tile__fields">
            <label className="pfield">
                <span>Calorías</span>
                <input
                    className="field"
                    inputMode="numeric"
                    value={goals.fields.kcal}
                    onChange={(e) => goals.type({ kcal: e.target.value })}
                    placeholder="2700"
                />
            </label>
            <label className="pfield">
                <span>Proteína (g)</span>
                <input
                    className="field"
                    inputMode="numeric"
                    value={goals.fields.protein}
                    onChange={(e) => goals.type({ protein: e.target.value })}
                    placeholder="120"
                />
            </label>
        </div>
        {goals.objective.rationale && <p className="goals-tile__why">{goals.objective.rationale}</p>}
        {goals.warning && <p className="goals-tile__warn">{goals.warning}</p>}
        <p className="goals-tile__note">Es una orientación, no consejo médico.</p>
        {goals.message && <p className={goals.message.isError ? 'notice notice--error' : 'goals-tile__ok'}>{goals.message.text}</p>}
        <button className="btn-main btn-main--accent" disabled={goals.saving || !goals.loaded} onClick={goals.save}>
            {goals.saving ? 'Guardando...' : 'Guardar metas'}
        </button>
    </section>
);

export default DailyGoalsSection;
