const MUSCLE_ICON: Record<string, string> = {
    Pectorales: 'musculo-pectorales',
    Dorsales: 'musculo-dorsales',
    Deltoides: 'musculo-deltoides',
    Bíceps: 'musculo-biceps',
    Tríceps: 'musculo-triceps',
    Abdominales: 'musculo-abdominales',
    Cuádriceps: 'musculo-cuadriceps',
    Isquiotibiales: 'musculo-isquiotibiales',
    Glúteos: 'musculo-gluteos',
    Gemelos: 'musculo-gemelos',
    Lumbares: 'musculo-lumbares',
    Oblicuos: 'musculo-oblicuos',
    'Full body': 'musculo-cuerpo-completo',
    Piernas: 'musculo-piernas'
};

export const muscleIconName = (muscleGroup: string | null | undefined, sex?: string | null) => {
    const icon = muscleGroup ? MUSCLE_ICON[muscleGroup] : undefined;
    if (!icon) return 'mancuerna';
    return sex === 'mujer' ? `${icon}-mujer` : icon;
};

export const MUSCLE_GROUPS = Object.keys(MUSCLE_ICON);
