# Arquitectura

```
React (views → hooks → services) ──► Supabase (Auth, Postgres con RLS)
        │                                   │
        │ Capacitor (app Android)           ├─ Edge Functions ──► Gemini
        │                                   └─ pg_cron ──► send-notifications ──► Firebase / Web Push
        └─► Sentry (errores y rendimiento, sin datos personales)
```

## Reglas

- Las vistas no hablan con Supabase: todo pasa por `src/services`, que devuelve `ServiceResult`.
- Cada tabla tiene RLS por `user_id`; los permisos se conceden de forma explícita.
- El cupo de IA se consume en la base (`consume_ai_quota`) antes de llamar al modelo.
- Los avisos se calculan con la zona horaria de cada persona. Las horas del día salen de una semilla, sin guardarse.
- Borrar una cuenta borra todo por cascada.
- `time.ts` está duplicado en dos funciones; una prueba exige que las copias sean iguales.
