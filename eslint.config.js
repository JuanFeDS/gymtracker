import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
    globalIgnores(['dist', 'android', 'coverage']),
    {
        files: ['**/*.{ts,tsx}'],
        extends: [js.configs.recommended, tseslint.configs.recommended, reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
        languageOptions: {
            ecmaVersion: 2020,
            globals: globals.browser
        }
    },
    // Una promesa sin atender esconde errores: o se espera, o se marca con void.
    {
        files: ['src/**/*.{ts,tsx}'],
        languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
        rules: { '@typescript-eslint/no-floating-promises': 'error' }
    },
    // Capas: la interfaz pasa por hooks; de los servicios solo puede tomar tipos (y el registro de errores).
    {
        files: ['src/views/**/*.tsx', 'src/components/**/*.tsx', 'src/App.tsx'],
        rules: {
            '@typescript-eslint/no-restricted-imports': [
                'error',
                {
                    patterns: [
                        {
                            regex: 'services/(?!errorReporting)',
                            message: 'Usa un hook: la interfaz no llama servicios directamente.',
                            allowTypeImports: true
                        }
                    ]
                }
            ]
        }
    }
]);
