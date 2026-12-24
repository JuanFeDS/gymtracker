import type { ReactNode } from 'react';

interface SegmentedProps<T> {
    label: string;
    options: readonly T[];
    value: T | null;
    onChange: (option: T) => void;
    format?: (option: T) => ReactNode;
    className?: string;
}

function Segmented<T extends string | number>({ label, options, value, onChange, format, className }: SegmentedProps<T>) {
    return (
        <div className={className ? `segmented ${className}` : 'segmented'} role="group" aria-label={label}>
            {options.map((option) => (
                <button key={option} type="button" aria-pressed={value === option} onClick={() => onChange(option)}>
                    {format ? format(option) : option}
                </button>
            ))}
        </div>
    );
}

export default Segmented;
