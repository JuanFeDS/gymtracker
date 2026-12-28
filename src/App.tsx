import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Layout from './components/Layout';
import PageHeader from './components/PageHeader';
import Toast from './components/Toast';
import OnboardingView from './views/OnboardingView';
import ResetPasswordView from './views/ResetPasswordView';

const HomeView = lazy(() => import('./views/HomeView'));
const WeightView = lazy(() => import('./views/WeightView'));
const MealsView = lazy(() => import('./views/MealsView'));
const WorkoutView = lazy(() => import('./views/WorkoutView'));
const ProfileView = lazy(() => import('./views/ProfileView'));
import { useWeightLogs } from './hooks/useWeightLogs';
import { useUserProfile } from './hooks/useUserProfile';
import { useToast } from './hooks/useToast';
import WelcomeModal from './components/WelcomeModal';
import type { PulseRequest } from './components/PulseCard';
import { useDeviceSync } from './hooks/useDeviceSync';
import { useAndroidBack } from './hooks/useAndroidBack';
import { useBackHandler } from './hooks/useBackHandler';
import { OPEN_PUSH_EVENT } from './constants';
import LoadError from './components/LoadError';
import ConsentGate from './components/ConsentGate';
import { TERMS_VERSION } from './constants';
import { DIMENSIONS } from './constants';
import type { Dimension } from './types';

const readPulseRequest = (): PulseRequest | null => {
    const params = new URLSearchParams(window.location.search);
    const dimension = params.get('pulso') as Dimension | null;
    return dimension && DIMENSIONS.some((item) => item.id === dimension) ? { dimension, promptId: params.get('p') } : null;
};

const TAB_COPY: Record<string, { subtitle: string; title: string }> = {
    home: { subtitle: 'Resumen del día', title: 'Hoy' },
    meals: { subtitle: 'Alimentación diaria', title: 'Comidas' },
    workout: { subtitle: 'Tu sesión de fuerza', title: 'Entreno' },
    weight: { subtitle: 'Seguimiento corporal', title: 'Peso corporal' },
    profile: { subtitle: 'Tu cuenta', title: 'Perfil' }
};

function App() {
    const [activeTab, setActiveTab] = useState('home');
    const { toast, showToast, hideToast } = useToast();
    useAndroidBack();
    useBackHandler(activeTab !== 'home', () => setActiveTab('home'));
    const {
        profile,
        initializing,
        syncing,
        profileFailed,
        retryProfile,
        authError,
        recovering,
        pendingConfirmation,
        showWelcome,
        register,
        login,
        logout,
        markTermsAccepted,
        deleteAccount,
        updateProfile,
        changePassword,
        completeRecovery,
        requestPasswordReset,
        resendConfirmation,
        cancelPendingConfirmation,
        dismissWelcome
    } = useUserProfile();
    const {
        logs: weightLogs,
        addFromInput,
        deleteLog,
        reload: reloadWeights,
        loading: weightLoading,
        fetching: weightFetching,
        loadError: weightError
    } = useWeightLogs(profile?.id);
    const [weightDraft, setWeightDraft] = useState({ owner: profile?.id, value: '' });
    const newWeight = weightDraft.owner === profile?.id ? weightDraft.value : '';
    const setNewWeight = (value: string) => setWeightDraft({ owner: profile?.id, value });
    const [pulseRequest, setPulseRequest] = useState(readPulseRequest);

    const clearPulseRequest = () => {
        setPulseRequest(null);
        if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
    };

    useEffect(() => {
        const openFromPush = () => {
            const request = readPulseRequest();
            if (!request) return;
            setPulseRequest(request);
            setActiveTab('home');
        };
        openFromPush();
        window.addEventListener(OPEN_PUSH_EVENT, openFromPush);
        return () => window.removeEventListener(OPEN_PUSH_EVENT, openFromPush);
    }, []);

    const reportPushError = useCallback(() => showToast('No se pudieron activar los avisos en este celular', 'error'), [showToast]);
    useDeviceSync(profile?.id, reportPushError);

    const headerCopy = useMemo(() => TAB_COPY[activeTab] ?? TAB_COPY.home, [activeTab]);
    const subtitle = profile ? `${headerCopy.subtitle} · ${profile.alias}` : headerCopy.subtitle;

    const handleAddWeight = async () => {
        const result = await addFromInput(newWeight);
        if (!result.success) {
            showToast(result.error ?? 'No se pudo guardar el peso.', 'error');
            return;
        }
        setNewWeight('');
        showToast('Peso registrado exitosamente', 'success');
    };

    const handleDeleteWeight = async (id: string) => {
        const result = await deleteLog(id);
        if (!result.success) showToast(result.error ?? 'No se pudo eliminar el peso.', 'error');
    };

    useEffect(() => {
        if (authError) {
            showToast(authError, 'error');
        }
    }, [authError, showToast]);

    if (initializing) {
        return (
            <div className="splash" role="status" aria-label="Cargando">
                <img src={`${import.meta.env.BASE_URL}icons/logo.png`} width={72} height={72} alt="" />
            </div>
        );
    }

    if (recovering) {
        return <ResetPasswordView onSubmit={completeRecovery} />;
    }

    if (profileFailed) {
        return (
            <div className="consent-gate">
                <LoadError message="No pudimos cargar tu cuenta." onRetry={retryProfile} />
                <button type="button" className="btn-text" onClick={logout}>
                    Cerrar sesión
                </button>
            </div>
        );
    }

    if (!profile) {
        return (
            <OnboardingView
                onRegister={register}
                onLogin={login}
                onRequestReset={requestPasswordReset}
                onResendConfirmation={resendConfirmation}
                onCancelPending={cancelPendingConfirmation}
                pendingConfirmation={pendingConfirmation}
                syncing={syncing}
                authError={authError}
            />
        );
    }

    if (profile.termsVersion !== TERMS_VERSION) {
        return <ConsentGate onAccepted={markTermsAccepted} onLogout={logout} />;
    }

    return (
        <>
            <WelcomeModal open={showWelcome} onClose={dismissWelcome} username={profile.alias} />

            {toast && <Toast message={toast.message} type={toast.type} onClose={hideToast} />}
            <Layout activeTab={activeTab} onTabChange={setActiveTab}>
                <div className="flex flex-col gap-md app-screen">
                    <PageHeader subtitle={subtitle} title={headerCopy.title} />
                    <Suspense fallback={<p className="tile__hint">Cargando...</p>}>
                        <section className="app-content">
                            {activeTab === 'home' && (
                                <HomeView
                                    userId={profile.id}
                                    weightLogs={weightLogs}
                                    onNavigate={setActiveTab}
                                    pulseRequest={pulseRequest}
                                    onPulseHandled={clearPulseRequest}
                                />
                            )}

                            {activeTab === 'meals' && <MealsView userId={profile.id} />}

                            {activeTab === 'workout' && <WorkoutView userId={profile.id} onNotify={showToast} />}

                            {activeTab === 'weight' && (
                                <WeightView
                                    logs={weightLogs}
                                    newValue={newWeight}
                                    onChange={setNewWeight}
                                    onSubmit={handleAddWeight}
                                    onDelete={handleDeleteWeight}
                                    loadError={weightError}
                                    onRetry={reloadWeights}
                                    loading={weightLoading}
                                    fetching={weightFetching}
                                />
                            )}

                            {activeTab === 'profile' && (
                                <ProfileView
                                    profile={profile}
                                    weightKg={weightLogs[0]?.weight ?? null}
                                    onUpdate={updateProfile}
                                    onChangePassword={changePassword}
                                    onLogout={logout}
                                    onDeleteAccount={deleteAccount}
                                />
                            )}
                        </section>
                    </Suspense>
                </div>
            </Layout>
        </>
    );
}

export default App;
