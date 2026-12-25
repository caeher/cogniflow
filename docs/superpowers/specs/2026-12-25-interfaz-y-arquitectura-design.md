# Interfaz y arquitectura base de CogniFlow

> Ampliada por `2026-12-25-persistencia-y-tutor-design.md`, que implementa el motor, la IA y la persistencia, y sustituye Supabase.

Fuente: `docs/CogniFlow_Guia_Tecnica.docx`. Este documento solo fija el alcance de la primera fase.

## Objetivo

Entregar las cinco pantallas del MVP navegables y la estructura modular completa. El motor, la IA y la persistencia quedan como contratos tipados sin implementar.

## Qué funciona en esta fase

- Pantallas: `/learn`, `/learn/[id]`, `/learn/[id]/map`, `/progress` y `/settings`.
- Los cinco bloques de Generative UI, validados con Zod antes de montarse.
- El simulador de descenso del gradiente: es cálculo local de la interfaz.
- Tema y preferencias, guardados en el navegador.

## Qué es contrato sin implementación

| Módulo | Comportamiento actual |
|---|---|
| `lib/learning/{orchestrator,mastery,prerequisites}` | Lanza `NotImplementedError` |
| `lib/ai/provider` | Lanza `NotImplementedError` |
| `lib/db/{client,server}` | Lanza `NotImplementedError` |
| `/api/learning/*` | Valida la entrada (400) y responde 501 |
| `supabase/` | Sin migraciones ni seed |

## Decisiones

1. **La interfaz depende de `LearningClient`, no de fetch.** Hay dos adaptadores: `demo` (fixtures) y `http` (API). `NEXT_PUBLIC_LEARNING_BACKEND` elige; por defecto, `demo`.
2. **Los datos demo no simulan el motor.** Un intento muestra feedback fijo y no cambia el dominio. La interfaz lo indica.
3. **Los perfiles A y B son los de la guía (cap. 7)**, etiquetados como ficticios.
4. **Acento ciruela propio**, para no sugerir un aval de la UES.

## Ampliaciones a la guía

- `chat.message` se añade a las acciones de `POST /events`: la guía no define cómo enviar un mensaje al tutor.
- `chart` acepta `title`, `xLabel` y `yLabel` opcionales, porque el cap. 10 pide ejes rotulados.
- `quiz`, `flashcard` y `gradient` aceptan `activityId` opcional. Sin él, no emiten eventos.
- `POST /sessions` acepta `minutes` opcional: el flujo de la guía pide disponibilidad, pero su contrato no la incluye.
- Punto abierto: la guía puntúa «correcto con pista», pero el bloque `quiz` no define pistas. La interfaz envía `hintUsed: false`.
- Aristas del grafo no definidas en la guía: números → funciones, números → vectores, funciones → pérdida, descenso → tasa. Requieren revisión antes del seed.

- `npx ues-ui skill` (guía, cap. 3) no existe en ues-ui 0.1.3: el paquete no publica ningún binario. `AGENTS.md` enlaza su documentación.

## Errores

- Bloque inválido o de tipo desconocido: aviso en su lugar, sin montar nada.
- Fallo de una acción: mensaje con opción de reintentar; se conserva la entrada.
- Sesión inexistente: página 404 con vuelta al inicio.
