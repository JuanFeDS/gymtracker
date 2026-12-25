# Arquitectura

```
React (views → hooks → services) ──► Supabase (Auth, Postgres con RLS)
        │                                   │
        │ Capacitor (app Android)           ├─ Edge Functions ──► Gemini
        │                                   └─ pg_cron ──► send-notifications ──► Firebase / Web Push
        └─► Sentry (errores y rendimiento, sin datos personales; las funciones envían solo errores)
```

## Reglas

- Las vistas no hablan con Supabase: todo pasa por `src/services`, que devuelve `ServiceResult`.
- El estado de los datos vive en `src/hooks` y los cálculos sin React en `src/utils`; el resumen diario se arma en `daily-report/payload.ts`.
- Las llamadas a Gemini y Firebase tienen tiempo límite.
- Las series de un entreno abierto que no se puedan enviar quedan en el teléfono (`services/pendingSets.ts`) y se reenvían con el mismo identificador; el entreno no se puede terminar mientras queden. Las que el servidor rechace por sus datos se muestran para que la persona las descarte.
- Sin señal, la app abre con el último perfil y el entreno abierto guardados en el teléfono (`services/offlineCache.ts`), siempre que la sesión siga guardada. Las copias se borran al cerrar sesión.
- Las sesiones no tienen permiso de `TRUNCATE`, `REFERENCES` ni `TRIGGER` sobre las tablas.
- Cada tabla tiene RLS por `user_id`; los permisos se conceden de forma explícita.
- El cupo de IA lo consume solo el servidor (`consume_ai_quota_for`) antes de llamar al modelo.
- Las consultas que pueden pasar de 1000 filas se piden por páginas (`src/services/pagination.ts`).
- Las funciones comparten sesión, respuestas, cupo y llamada al modelo en `supabase/functions/_shared`.
- Los avisos se calculan con la zona horaria de cada persona. Las horas del día salen de una semilla, sin guardarse.
- Borrar una cuenta borra todo por cascada.

## Decisiones

| Decisión | Por qué | Costo que se acepta |
|---|---|---|
| Supabase sin servidor propio | Una sola persona lo mantiene | La autorización vive en las políticas de la base; por eso se prueban antes de publicar |
| Las funciones leen con la sesión de quien llama | Si una función falla, la base sigue negando lo ajeno | La clave de servicio queda para el cupo, los avisos y el borrado de cuentas |
| El cupo no lo puede consumir la app | Una sesión podía gastar el cupo global sin usar el modelo | Cada llamada al modelo hace una consulta más |
| Los avisos web solo se envían a servicios conocidos | La función hace peticiones a la dirección guardada | Un navegador con otro servicio de avisos no podría activarlos |
| Menos cupo el primer día de una cuenta | Unas pocas cuentas recién creadas no agotan el cupo de todos | Quien empieza tiene 10 comidas ese día |
| Política de contenido como `<meta>` | GitHub Pages no permite cabeceras propias | No aplica `frame-ancestors` |
| Sin copia de seguridad de Android | La sesión quedaría guardada en la copia del teléfono | Al cambiar de teléfono hay que volver a entrar |

## Tablas sin uso todavía

`routines`, `routine_exercises`, `activities`, `food_preferences`, `day_context`, `skips`, `experiments`, `suggestions` y `weekly_digests` existen con sus políticas, pero la app aún no las lee ni escribe.
