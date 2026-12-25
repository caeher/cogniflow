# CogniFlow

Motor de aprendizaje adaptativo: detecta prerrequisitos, propone actividades y ajusta la ruta según las respuestas.

**Estado:** recorrido funcional de extremo a extremo: diagnóstico, ruta adaptativa, tutor con respuestas en streaming y progreso guardado. El acceso de usuarios sigue siendo simulado.

## Inicio rápido

```bash
npm install
npm run dev
```

Abre http://localhost:3000. Funciona sin configurar nada: guarda los datos en `data/cogniflow.db` y usa lecciones preparadas.

### Configuración

Copia `.env.example` a `.env.local`. Todas las variables son opcionales.

| Variable | Uso | Si falta |
|---|---|---|
| `DATABASE_URL` | PostgreSQL (`postgres://…`) | Se usa SQLite |
| `SQLITE_PATH` | Archivo de SQLite | `data/cogniflow.db` |
| `LLM_API_KEY` | Clave de la API de Claude para el tutor | Lecciones preparadas, marcadas como tales |
| `LLM_MODEL` | Modelo del tutor | `claude-opus-5-6` |
| `NEXT_PUBLIC_LEARNING_BACKEND` | `demo` muestra los perfiles A y B sin guardar nada | Se usa la API |

Las tablas se crean al recibir la primera petición. Si `DATABASE_URL` está definida pero PostgreSQL no responde, la API devuelve un error: no cambia a SQLite, para no repartir los datos entre dos bases.

SQLite necesita un disco persistente. En plataformas sin él, como Vercel, usa PostgreSQL.

| Comando | Uso |
|---|---|
| `npm test` | Pruebas. Las del servidor se ejecutan en SQLite y en PostgreSQL embebido (PGlite) |
| `npm run lint` | ESLint |
| `npm run typecheck` | Tipos |
| `npm run build` | Compilación de producción |

## Arquitectura

```text
Pantallas (src/app) y componentes (src/components)
  ├─ lecturas ─→ lib/learning/queries ─→ orchestrator  o  demo/fixtures
  └─ acciones ─→ lib/client ─→ http-client ─→ /api/learning/*  (o demo-client)
                                                   └─→ orchestrator
                                                        ├─ mastery, prerequisites, questions
                                                        ├─ ai/provider ─→ API de Claude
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
| `src/app/api/learning` | `sessions`, `turns`, `events` y `progress` |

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
- La cuenta es simulada (`src/lib/account.ts`): acepta cualquier correo y contraseña, y no protege las rutas. `error@ejemplo.com` muestra el error de acceso.
- Los datos pertenecen al navegador, mediante una cookie `httpOnly`, y no a la cuenta. Quien comparta navegador comparte progreso; borrar las cookies lo pierde.
- El límite de turnos es por navegador, así que no evita el abuso. Antes de publicar con una clave real hace falta autenticación y un límite de gasto en el proveedor.
- El nivel declarado en el onboarding no influye en la ruta.

## Créditos

Componentes de [ues-ui](https://github.com/caeher/ues-ui) (MIT). CogniFlow no cuenta con el aval de la Universidad de El Salvador.
