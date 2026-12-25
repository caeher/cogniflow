# CogniFlow

- Diseño del producto: `docs/CogniFlow_Guia_Tecnica.docx`. Alcance actual: `docs/superpowers/specs/`.
- Antes de construir interfaces, consulta https://caeher.github.io/ues-ui/llms-full.txt. Importa siempre desde la raíz de `ues-ui` y usa tokens semánticos.
- La interfaz solo habla con el backend a través de `LearningClient` (`src/lib/client`).
- Todo bloque generado pasa por `ActivityRenderer`. Un bloque nuevo se añade en `genui/schema`, `genui/registry` y su `switch`.
- El Markdown del tutor se muestra con `components/markdown` (Streamdown), no con `AiResponse`.
- El SQL de `src/lib/db` debe funcionar en SQLite y PostgreSQL. Las migraciones publicadas no se editan: se añade otra.
- La respuesta correcta de una actividad nunca sale del servidor. Solo puntúan las preguntas de `lib/learning/questions`.
- Antes de dar algo por terminado: `npm test`, `npm run lint`, `npm run typecheck` y `npm run build`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
