import { useState } from 'react';
import { acceptTerms } from '../services/consentService';

export function useAcceptTerms(onAccepted: () => void) {
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const accept = async () => {
        setSaving(true);
        const result = await acceptTerms();
        if (result.success) return onAccepted();
        setSaving(false);
        setError(result.error ?? '');
    };

    return { accept, saving, error };
}
