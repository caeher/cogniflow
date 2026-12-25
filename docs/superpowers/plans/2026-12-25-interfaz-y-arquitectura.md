# Plan: interfaz y arquitectura base

**Spec:** `docs/superpowers/specs/2026-12-25-interfaz-y-arquitectura-design.md`

**Stack:** Next.js App Router, React 19, ues-ui 0.1.3, Tailwind v4, Zod, React Flow, Recharts, Vitest.

## Restricciones

- Componentes generales siempre desde la raíz de `ues-ui`.
- Nunca se renderiza HTML ni código procedente del modelo.
- La respuesta correcta de un quiz no viaja en el bloque público.
- Lo no implementado falla de forma explícita.

## Tareas

1. **Contratos**: `genui/schema`, `learning/{types,contracts,errors}`. Prueba: `tests/genui-schema.test.ts`.
2. **Simulación**: `lib/gradient.ts`. Prueba: `tests/gradient.test.ts` (0.15 converge, 1 oscila, 1.1 diverge).
3. **Módulos de servidor y API**: stubs y rutas. Prueba: `tests/api.test.ts` (400 y 501).
4. **Datos demo y clientes**: `demo/fixtures`, `client/*`. Prueba: `tests/fixtures.test.ts`.
5. **Actividades y renderer**. Prueba: `tests/activity-renderer.test.tsx`.
6. **Pantallas y shell**. Comprobación en navegador, escritorio y móvil.
7. **Verificación**: lint, typecheck, tests y build.

## Siguiente fase

Ver `docs/superpowers/specs/2026-12-25-persistencia-y-tutor-design.md`.
