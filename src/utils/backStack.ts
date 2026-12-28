type Handler = () => void;

const handlers: Handler[] = [];

export const pushBackHandler = (handler: Handler) => {
    handlers.push(handler);
    return () => {
        const index = handlers.indexOf(handler);
        if (index >= 0) handlers.splice(index, 1);
    };
};

// Atiende lo último que se abrió. Devuelve false si no queda nada que cerrar.
export const goBack = () => {
    const handler = handlers.at(-1);
    handler?.();
    return Boolean(handler);
};
