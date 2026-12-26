import { Component } from 'react';
import type { ReactNode } from 'react';
import { logError } from '../services/errorReporting';

interface Props {
    children: ReactNode;
}

interface State {
    hasError: boolean;
}

export default class ErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError(): State {
        return { hasError: true };
    }

    componentDidCatch(error: Error) {
        logError('Error capturado por ErrorBoundary:', error);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="consent-gate" role="alert">
                    <h1>Algo salió mal</h1>
                    <p>La app encontró un error inesperado. Tus registros están a salvo.</p>
                    <button type="button" className="btn-main" onClick={() => window.location.reload()}>
                        Recargar
                    </button>
                </div>
            );
        }

        return this.props.children;
    }
}
