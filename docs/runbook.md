# Qué hacer si algo falla

Responsable: quien mantiene el repositorio. Los avisos de fallo llegan por correo de GitHub.

| Señal | Qué significa | Primer paso |
|---|---|---|
| Falla «La web responde» | GitHub Pages caído o despliegue roto | Revisar la última corrida de «Deploy gymtracker to Pages» y revertir el commit si hace falta |
| Falla «Los avisos y la copia…» | El cron lleva 45 min sin correr, todos los envíos fallan o la copia lleva más de 30 h sin hacerse | Consultar `select * from job_runs;` y `select created, status_code, content from net._http_response order by created desc limit 10;` |
| Falla «Permisos de la base de datos» | Una migración dejó datos visibles a otra cuenta | El despliegue queda detenido. Si dice «address already in use», es la máquina de GitHub: `gh run rerun <id> --failed`. Si no, revisar la política de la tabla que nombra el error |
| Falla «Audit» en el despliegue | Una librería publicó una vulnerabilidad alta o crítica | `npm audit fix`, `npm test`, commit |
| Error nuevo en Sentry | La app falló en el dispositivo de alguien | Reproducir con el mensaje; los informes no traen datos de la persona |
| Alguien pide borrar su cuenta por correo | Solicitud de la página de borrado | Verificar que escribe desde el correo de la cuenta y borrarla en Supabase → Authentication (máximo 15 días hábiles) |

## Monitores externos

Sentry revisa cada 5 minutos la web («Web de Root») y el chequeo de salud («Avisos y copia diaria»). Tres fallos seguidos abren una incidencia y la regla de prioridad alta manda correo.

## Recuperar datos borrados

Cada día a las 3 a. m. (Bogotá) la base copia sus tablas a `backup.rows` y guarda máximo 8 días. En Supabase → SQL Editor:

```sql
select taken_at, count(*) from backup.rows group by 1 order by 1 desc;

-- Devuelve lo que le falte a una persona según la copia elegida; no sobrescribe nada.
select backup.restore_user('<user_id>', '<taken_at>');
```

`restore_user` devuelve todo lo que falte desde esa copia, también lo que la persona borró a propósito.

Para un dato cambiado por error: tomar antes una copia nueva (`select backup.take_snapshot();`) y corregir la fila con `UPDATE` leyendo de `backup.rows`. No borrar la fila: en entrenos, ejercicios y rutinas se borrarían también las que dependen de ella.

Eliminar una cuenta borra sus copias, y la copia vive en el mismo proyecto: no sirve si el proyecto se pierde.

## Si dejan de salir los avisos

Sentry → Crons → `avisos` recibe una señal en cada corrida (cada 15 minutos) y manda correo si falta o si todos los envíos fallan.

## Desplegar

Con la variable `PUBLISH_SERVER` en `true` (GitHub → Settings → Secrets and variables → Actions → Variables), cada `push` a `main` aplica las migraciones, publica las funciones y después la web. Necesita los secretos `SUPABASE_ACCESS_TOKEN` y `SUPABASE_DB_PASSWORD`. Sin la variable, el trabajo `server` sale como omitido y el servidor se publica a mano:

- Web: cada push a `main` corre permisos de la base, lint, tipos, pruebas, auditoría y build.
- Base de datos: migraciones en `supabase/migrations`.
- Funciones: `supabase/functions`. Solo `send-notifications` va con `verify_jwt` apagado.
- Android: `scripts/release-android.ps1` genera el paquete firmado que se sube a Play.

## Cuánto se está usando

En Supabase → SQL Editor. El cupo global es de 500 llamadas al día; Sentry avisa al llegar al 80 %.

```sql
select day, kind, sum(used) as llamadas, count(distinct user_id) as cuentas
from public.ai_usage where day > current_date - 14 group by day, kind order by day desc, kind;

select job, ran_at, sent, failed, last_failure_at from public.job_runs;
```

La latencia de las funciones está en Supabase → Edge Functions → Logs; una respuesta del modelo de más de 15 s llega además a Sentry.

## Tipos de la base

Después de cada migración, regenerar `src/types/database.ts` desde Supabase (API Docs → Tables → Generate types).
