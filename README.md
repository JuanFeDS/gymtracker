# Root

App para registrar comidas, peso, entrenamiento, sueño y cómo te sientes. Web instalable y app Android.

- Web: https://juanfeds.com/gymtracker/
- [Política de privacidad](https://juanfeds.com/gymtracker/privacidad.html)

## Qué hace

- **Comidas:** describe lo que comiste y estima calorías y proteína; aprende tus comidas repetidas.
- **Peso, entreno y sueño:** registro rápido, tendencia y metas.
- **Pulso:** tres preguntas cortas al día, a horas variables.
- **Resumen del día:** balance y plan para mañana.

## Tecnología

React 19, TypeScript, Vite, Capacitor (Android), Supabase (Auth, Postgres, Edge Functions), Gemini y Firebase Cloud Messaging.

## Desarrollo

Requiere Node 24 o superior. Crea `.env` con `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (opcional: `VITE_SENTRY_DSN`).

```
npm ci
npm run dev
npm test
npm run typecheck
npm run lint
npm run build
```

Las pruebas viven en `tests/` con la misma estructura del código (`src/` y `supabase/functions/`). `npm test -- --coverage` falla si la cobertura baja del mínimo de `vitest.config.ts`; CI lo exige antes de publicar.

La app Android necesita además JDK 21, el SDK de Android y `android/app/google-services.json`.

## Más

- [Arquitectura](docs/architecture.md)
- [Qué hacer si algo falla](docs/runbook.md)

## Contacto

rootgymtracker@gmail.com
