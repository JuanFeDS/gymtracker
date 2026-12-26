import type { MealMoment } from './types';

export const DIMENSIONS = [
    { id: 'animo', label: 'Ánimo', icon: 'animo', question: '¿Cómo está tu ánimo?', low: 'muy bajo', high: 'muy bueno' },
    { id: 'energia', label: 'Energía', icon: 'energia', question: '¿Cuánta energía tienes?', low: 'nada', high: 'a tope' },
    { id: 'estres', label: 'Estrés', icon: 'estres', question: '¿Cuánto estrés sientes?', low: 'nada', high: 'muchísimo' },
    { id: 'apetito', label: 'Apetito', icon: 'apetito', question: '¿Cuánta hambre has tenido?', low: 'nada', high: 'mucha' },
    {
        id: 'dolor_muscular',
        label: 'Dolor',
        icon: 'dolor-muscular',
        question: '¿Cuánto te duelen los músculos?',
        low: 'nada',
        high: 'mucho'
    },
    { id: 'motivacion', label: 'Motivación', icon: 'motivacion', question: '¿Cuánta motivación tienes?', low: 'ninguna', high: 'mucha' }
] as const;

export const MOMENTS: Array<{ id: MealMoment; label: string }> = [
    { id: 'desayuno', label: 'Desayuno' },
    { id: 'almuerzo', label: 'Almuerzo' },
    { id: 'merienda', label: 'Merienda' },
    { id: 'cena', label: 'Cena' },
    { id: 'otro', label: 'Otro' }
];

export const TERMS_VERSION = '2026-12-24';

export const PRIVACY_URL = 'https://juanfeds.com/gymtracker/privacidad.html';

export const OPEN_PUSH_EVENT = 'root:push-open';
