// Campos numéricos escritos con coma decimal.
export const toInput = (value: number | null) => (value === null ? '' : String(value).replace('.', ','));
export const fromInput = (value: string) => {
    const parsed = Number(value.replace(',', '.'));
    return value.trim() !== '' && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};
