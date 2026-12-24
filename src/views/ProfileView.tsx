import ObjectiveSection from '../components/profile/ObjectiveSection';
import DailyGoalsSection from '../components/profile/DailyGoalsSection';
import AccountSection, { type AccountProps } from '../components/profile/AccountSection';
import { useObjective } from '../hooks/useObjective';

type ProfileViewProps = AccountProps & { weightKg: number | null };

const ProfileView: React.FC<ProfileViewProps> = ({ weightKg, ...account }) => {
    const { profile } = account;
    const goals = useObjective(profile.id);

    return (
        <div className="profile-grid">
            <ObjectiveSection userId={profile.id} weightKg={weightKg} goals={goals} />
            <DailyGoalsSection goals={goals} />

            <div className="profile-side">
                <section className="tile tile--surface profile-hero">
                    <div className="profile-avatar">{profile.alias.slice(0, 2).toUpperCase()}</div>
                    <div>
                        <h2 className="profile-hero__name">{profile.alias}</h2>
                        <p className="profile-hero__mail">{profile.email}</p>
                    </div>
                </section>

                <AccountSection {...account} />
            </div>
        </div>
    );
};

export default ProfileView;
