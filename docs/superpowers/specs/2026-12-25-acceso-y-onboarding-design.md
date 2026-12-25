# Acceso y onboarding

Amplía `2026-12-25-interfaz-y-arquitectura-design.md`. Solo interfaz, con datos estáticos.

## Flujo

1. Sin sesión, cualquier pantalla de la aplicación lleva a `/login`. Desde ahí se llega a `/signup` y `/recover`.
2. Una cuenta nueva pasa por `/onboarding`: tema → nivel y tiempo → diagnóstico → ruta inicial.
3. Al terminar se abre la sesión de ejemplo. Iniciar sesión con un correo desconocido salta el onboarding.

## Portada

`/` es pública y ya no redirige a `/learn`. Muestra las rutas de los perfiles A y B, el simulador real y los pasos del onboarding. Con la sesión abierta, sus botones llevan a la aplicación.

## Decisiones

- `lib/account` guarda nombre, correo y avance en el navegador. Nunca guarda la contraseña.
- `AccountGate` ordena la navegación en el cliente. No es seguridad: con cuentas reales, el servidor debe comprobar la sesión.
- El onboarding crea la sesión y obtiene las preguntas con `LearningClient`. No corrige respuestas en el navegador.
- `/onboarding` tiene layout propio a pantalla completa: panel de pasos fijo en escritorio, franja superior en móvil.
- La ruta final es fija y la pantalla lo indica.

## Pendiente

- `createSessionInput` no incluye el nivel declarado.
- Si se recarga a mitad del onboarding, se empieza de nuevo.
