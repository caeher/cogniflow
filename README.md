# CogniFlow

Motor de aprendizaje adaptativo: detecta prerrequisitos, propone actividades y ajusta la ruta según las respuestas.

Incluye cuentas con contraseña, diagnóstico y ruta generados para el objetivo del estudiante, tutor con respuestas en streaming y progreso asociado a la cuenta.

## Inicio rápido

```bash
npm install
npm run dev
```

Configura una clave de OpenAI o Claude en `.env.local`, abre http://localhost:3000 y crea una cuenta. Por defecto, los datos se guardan en `data/cogniflow.db`.

### Configuración

Copia `.env.example` a `.env.local`. Para generar contenido necesitas una clave de OpenAI o Claude y una base de datos. SQLite funciona localmente sin configuración adicional.

| Variable | Uso | Si falta |
|---|---|---|
| `DATABASE_URL` | PostgreSQL (`postgres://…`) | Se usa SQLite |
| `SQLITE_PATH` | Archivo de SQLite | `data/cogniflow.db` |
| `OPENAI_API_KEY` | Clave del proyecto de OpenAI, solo en el servidor | Se usa Claude si está configurado |
| `OPENAI_MODEL` | Modelo de OpenAI compatible con Responses, streaming y salidas estructuradas | `gpt-5.4-mini` |
| `OPENAI_REASONING_EFFORT` | Esfuerzo de razonamiento del tutor. `gpt-5.4-mini` admite `none`, `low`, `medium`, `high` y `xhigh` | Se usa el valor predeterminado del modelo |
| `ANTHROPIC_API_KEY` | Clave de Claude. Alias anterior: `LLM_API_KEY` | Si tampoco hay clave de OpenAI, la generación queda deshabilitada |
| `ANTHROPIC_MODEL` | Modelo de Claude compatible con salidas estructuradas. Alias anterior: `LLM_MODEL` | `claude-opus-5-6` |
| `RESEND_API_KEY` | Clave de Resend | Recuperación por correo deshabilitada |
| `RESET_EMAIL_FROM` | Remitente autorizado en Resend, por ejemplo `CogniFlow <cuentas@ejemplo.com>` | Recuperación por correo deshabilitada |
| `APP_URL` | URL pública que usarán los enlaces de recuperación. En desarrollo local usa `http://localhost:3000` | Recuperación por correo deshabilitada |
| `NEXT_PUBLIC_LEARNING_BACKEND` | `demo` muestra los perfiles A y B y simula el acceso | Se usan la API y las cuentas reales |

Reinicia el servidor después de cambiar las variables. La integración con OpenAI usa Responses con JSON estructurado y `store: false`. La corrección y el cálculo de dominio se ejecutan en CogniFlow. [OpenAI Responses](https://developers.openai.com/api/docs/guides/streaming-responses)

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
| `src/lib/learning/questions.ts` | Validación y persistencia de preguntas y respuestas privadas, con compatibilidad para actividades anteriores |
| `src/lib/ai` | Prompt, formato de salida y proveedor LLM |
| `src/lib/db` | Conexión y migraciones |
| `src/app/api/learning` | `account`, `sessions`, `turns`, `events` y `progress` |

### Generative UI

1. Con el objetivo, el nivel declarado, el idioma y el tiempo disponible, el modelo genera un grafo de conceptos, una introducción y tres preguntas de diagnóstico. El servidor los valida y guarda juntos.
2. `ActivityRenderer` muestra las preguntas del diagnóstico y guarda cada respuesta al avanzar. La ruta se recalcula con el dominio registrado y el diagnóstico se puede retomar después de recargar.
3. En cada turno el modelo recibe el concepto recomendado, el historial reciente y las evidencias de esa sesión. Streamdown muestra el Markdown y `ActivityRenderer` muestra los bloques interactivos validados.
4. El tutor propone una actividad evaluable en cada lección y también cuando el estudiante la pide en el chat. Si la primera evaluación falla, el tutor intenta generar solo la pregunta de nuevo. La explicación y los bloques válidos se conservan. El servidor guarda la clave y el feedback de cada opción y publica solo la pregunta y sus opciones.

Si el proveedor devuelve una salida inválida, se reintenta una vez. Si la generación falla, el estudiante puede reintentar desde el mismo punto. Las sesiones y turnos guardados se pueden consultar aunque el proveedor esté caído.

### Fórmulas y diagramas del tutor

- Matemáticas con LaTeX. Usa `$x^2$` en línea o rodea la expresión con `$$` en líneas separadas para mostrarla en bloque.
- Química con KaTeX y `mhchem`. Por ejemplo, `$\ce{2H2 + O2 -> 2H2O}$` muestra los subíndices y la flecha de reacción.
- Pide un diagrama de flujo o un mapa conceptual sobre el concepto de la sesión. El diagrama admite ramas, flechas rotuladas, zoom y una vista textual de las conexiones. El Perfil A de la demo incluye un ejemplo sobre la pendiente.

### Probar con otro PostgreSQL

`TEST_DATABASE_URL=postgres://… npm test` usa ese servidor en vez de PGlite. Debe ser una base vacía y desechable.

## Limitaciones

- El contenido y la clave de las preguntas generadas pueden contener errores. El dominio se calcula con la clave guardada y se mide por concepto dentro de cada ruta.
- El dominio estimado sigue una regla heurística propuesta, sin validación psicométrica.
- Los turnos se limitan por cuenta. Un despliegue público puede aplicar además un límite de gasto en el proyecto del proveedor.
- El nivel que declara la persona orienta al tutor. La ruta se ajusta a las respuestas evaluadas.

## Créditos

Componentes de [ues-ui](https://github.com/caeher/ues-ui) (MIT). CogniFlow no cuenta con el aval de la Universidad de El Salvador.
