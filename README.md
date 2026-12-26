# CogniFlow

Motor de aprendizaje adaptativo: detecta prerrequisitos, propone actividades y ajusta la ruta según las respuestas.

Incluye cuentas con contraseña, diagnóstico, ruta adaptativa, tutor con respuestas en streaming y progreso asociado a cada cuenta.

## Inicio rápido

```bash
npm install
npm run dev
```

Abre http://localhost:3000 y crea una cuenta. Sin servicios externos, los datos se guardan en `data/cogniflow.db` y el tutor ofrece lecciones preparadas.

### Configuración

Copia `.env.example` a `.env.local`. Todas las variables son opcionales.

| Variable | Uso | Si falta |
|---|---|---|
| `DATABASE_URL` | PostgreSQL (`postgres://…`) | Se usa SQLite |
| `SQLITE_PATH` | Archivo de SQLite | `data/cogniflow.db` |
| `OPENAI_API_KEY` | Clave del proyecto de OpenAI, solo en el servidor | Se usa Claude si está configurado. En otro caso, lecciones preparadas |
| `OPENAI_MODEL` | Modelo de OpenAI compatible con Responses, streaming y salidas estructuradas | `gpt-5.4-mini` |
| `OPENAI_REASONING_EFFORT` | Esfuerzo de razonamiento del tutor. `gpt-5.4-mini` admite `none`, `low`, `medium`, `high` y `xhigh` | Se usa el valor predeterminado del modelo |
| `LLM_API_KEY` | Clave de Claude para instalaciones existentes | Lecciones preparadas si tampoco hay clave de OpenAI |
| `LLM_MODEL` | Modelo de Claude | `claude-opus-5-6` |
| `RESEND_API_KEY` | Clave de Resend | Recuperación por correo deshabilitada |
| `RESET_EMAIL_FROM` | Remitente autorizado en Resend, por ejemplo `CogniFlow <cuentas@ejemplo.com>` | Recuperación por correo deshabilitada |
| `APP_URL` | URL pública que usarán los enlaces de recuperación. En desarrollo local usa `http://localhost:3000` | Recuperación por correo deshabilitada |
| `NEXT_PUBLIC_LEARNING_BACKEND` | `demo` muestra los perfiles A y B y simula el acceso | Se usan la API y las cuentas reales |

Para activar el tutor, configura `OPENAI_API_KEY` en `.env.local` y reinicia el servidor. La integración usa [OpenAI Responses](https://developers.openai.com/api/docs/guides/streaming-responses) con JSON estructurado y `store: false`. El modelo recibe el contexto pedagógico de la sesión y el historial reciente. La corrección y el cálculo de dominio se ejecutan en CogniFlow.

Para fijar el esfuerzo para todo el tutor, añade `OPENAI_REASONING_EFFORT=medium` a `.env.local` y reinicia el servidor. Los niveles disponibles dependen del modelo. Si OpenAI rechaza el nivel por incompatibilidad, el tutor vuelve a pedir la respuesta con el esfuerzo predeterminado del modelo.

El registro y el inicio de sesión funcionan sin verificación por correo. Para mostrar y activar la recuperación de contraseña en cuentas reales, configura `RESEND_API_KEY`, `RESET_EMAIL_FROM` y `APP_URL`. Los enlaces caducan a los 30 minutos, se pueden usar una vez y el cambio de contraseña cierra las sesiones abiertas de la cuenta.

Al crear por primera vez una cuenta real desde un navegador con progreso de la versión anterior, CogniFlow vincula ese progreso a la cuenta nueva. Las contraseñas del acceso simulado eran de ejemplo. Quienes usaban ese acceso deben registrarse.

Las tablas se crean al recibir la primera petición. Si `DATABASE_URL` está definida pero PostgreSQL no responde, la API devuelve un error: no cambia a SQLite, para no repartir los datos entre dos bases.

SQLite necesita un disco persistente. En plataformas sin él, como Vercel, usa PostgreSQL.

| Comando | Uso |
|---|---|
| `npm test` | Pruebas. Las del servidor se ejecutan en SQLite y en PostgreSQL embebido (PGlite con una conexión) |
| `npm run lint` | ESLint |
| `npm run typecheck` | Tipos |
| `npm run build` | Compilación de producción |

## Arquitectura

```text
Pantallas (src/app) y componentes (src/components)
  ├─ lecturas ─→ lib/client/server ─→ orchestrator  o  demo/fixtures
  └─ acciones ─→ lib/client ─→ http-client ─→ /api/learning/*  (o demo-client)
                                              ├─→ auth ─→ cuentas, sesiones y correo de recuperación
                                              └─→ orchestrator
                                                    ├─ mastery, prerequisites, questions
                                                    ├─ ai/provider ─→ OpenAI Responses o Claude
                                                    └─ db ─→ PostgreSQL o SQLite
```

| Ruta | Contenido |
|---|---|
| `src/components/learning` | Conversación, mapa, diagnóstico y `ActivityRenderer` |
| `src/components/activities` | Actividades interactivas |
| `src/components/markdown.tsx` | Markdown y fórmulas en streaming con Streamdown |
| `src/lib/genui` | Esquema v1 y catálogo de bloques |
| `src/lib/learning/contracts.ts` | Entradas y salidas de la API |
| `src/lib/learning/{orchestrator,mastery,prerequisites}.ts` | Motor |
| `src/lib/learning/questions.ts` | Preguntas, respuestas y lecciones revisadas (solo servidor) |
| `src/lib/ai` | Prompt, formato de salida y proveedor LLM |
| `src/lib/db` | Conexión y migraciones |
| `src/app/api/learning` | `account`, `sessions`, `turns`, `events` y `progress` |

### Generative UI

1. `POST /api/learning/turns` pide un turno. El modelo devuelve JSON con `text` y `blocks`.
2. El servidor transmite el texto según llega y cada bloque cuando está completo y cumple `blockSchema`. Un bloque inválido se descarta.
3. Streamdown muestra el texto, y `ActivityRenderer` vuelve a validar cada bloque antes de montarlo.
4. Al terminar, el servidor asigna los identificadores, añade una pregunta revisada si es una lección y guarda el mensaje.

El modelo puede generar `flashcard`, `gradient` y `chart`. No escribe preguntas evaluables ni decide el dominio. Si su respuesta no sirve, se repite una vez y después se usa la lección preparada.

### Probar con otro PostgreSQL

`TEST_DATABASE_URL=postgres://… npm test` usa ese servidor en vez de PGlite. Debe ser una base vacía y desechable.

## Limitaciones

- El catálogo cubre 8 conceptos con 4 preguntas cada uno. Un objetivo ajeno a ellos empieza por la ruta del descenso del gradiente, y el tutor lo avisa.
- Las preguntas y las lecciones preparadas están solo en español. En una sesión en inglés, solo el texto del modelo cambia de idioma.
- El dominio estimado sigue una regla heurística propuesta, sin validación psicométrica.
- Los turnos se limitan por cuenta. Un despliegue público puede aplicar además un límite de gasto en el proyecto del proveedor.
- El nivel que declara la persona orienta al tutor. La ruta se ajusta a las respuestas evaluadas.

## Créditos

Componentes de [ues-ui](https://github.com/caeher/ues-ui) (MIT). CogniFlow no cuenta con el aval de la Universidad de El Salvador.
