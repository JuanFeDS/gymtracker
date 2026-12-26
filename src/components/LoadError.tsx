interface LoadErrorProps {
    message: string;
    onRetry: () => void;
}

const LoadError: React.FC<LoadErrorProps> = ({ message, onRetry }) => (
    <div className="notice notice--error" role="alert">
        <span>{message} Revisa tu conexión. </span>
        <button type="button" className="btn-text" onClick={onRetry}>
            Reintentar
        </button>
    </div>
);

export default LoadError;
