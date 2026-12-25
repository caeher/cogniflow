# Persistencia, motor y tutor en streaming

Amplía `2026-12-25-interfaz-y-arquitectura-design.md`. Donde difiere de la guía técnica, prevalece este documento.

## Cambios respecto a la guía

| Guía | Ahora | Motivo |
|---|---|---|
| Supabase (PostgreSQL, Auth, RLS) | PostgreSQL con `DATABASE_URL`; si no, SQLite | Arrancar sin servicios externos |
| RLS | Cada consulta filtra por estudiante en el servidor | SQLite no tiene RLS |
| Supabase Auth | Cookie `httpOnly` con un UUID por navegador | La autenticación real queda pendiente |
| `AiResponse` | Streamdown | Markdown a medio escribir y fórmulas |
| `POST /plan` | `POST /turns`, en streaming | Lección y respuesta comparten el mismo flujo |
| `chat.message` en `POST /events` | `POST /turns` con `text` | Igual |
| Tablas `concepts` y `prerequisites`, y seed | `lib/learning/{graph,questions}.ts` | El contenido se revisa y versiona con el código |
| `activities.private_answer` | `activities.question_id` | La respuesta no se copia a la base |

## Decisiones

1. **Un solo esquema SQL para ambas bases.** Fechas y JSON van como texto. Las migraciones se aplican al conectar.
2. **Sin cambio silencioso de base.** Si PostgreSQL está configurado y falla, es un error.
3. **Escrituras en fila por estudiante.** Cada transacción bloquea primero su fila en `learners`.
4. **Idempotencia.** `eventId` y `turnId` los genera el cliente. Repetirlos devuelve el resultado guardado. El turno inicial usa el id de la sesión.
5. **Solo puntúa el primer intento de cada actividad**, porque el feedback revela la respuesta. Una pregunta repetida en otra actividad cambia el score, pero no suma evidencia.
6. **El modelo no genera quizzes.** El servidor añade a cada lección la pregunta revisada menos respondida.
7. **Parar un turno lo descarta.** El mensaje del estudiante se conserva.

## Pendiente

- Autenticación real y traspaso de los datos del navegador a la cuenta.
- Prueba con la API real del modelo: hasta ahora se ha verificado con respuestas simuladas.
- Preguntas y lecciones en inglés.
