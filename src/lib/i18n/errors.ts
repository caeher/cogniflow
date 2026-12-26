import type { Language } from "@/lib/learning/types";

const errors: Record<string, string> = {
  "Escribe tu nombre.": "Enter your name.",
  "Usa 80 caracteres como máximo.": "Use at most 80 characters.",
  "Escribe un correo válido, como nombre@ejemplo.com.": "Enter a valid email, such as name@example.com.",
  "Escribe tu contraseña.": "Enter your password.",
  "Repite la contraseña.": "Repeat your password.",
  "Las contraseñas no coinciden.": "Passwords do not match.",
  "Usa 8 caracteres como mínimo.": "Use at least 8 characters.",
  "Usa 128 caracteres como máximo.": "Use at most 128 characters.",
  "Inicia sesión para continuar.": "Sign in to continue.",
  "Demasiados intentos. Inténtalo más tarde.": "Too many attempts. Please try again later.",
  "Demasiados intentos. Inténtalo en unos minutos.": "Too many attempts. Please try again in a few minutes.",
  "Ya existe una cuenta con este correo.": "An account with this email already exists.",
  "El correo o la contraseña no coinciden.": "The email or password is incorrect.",
  "El enlace ya se usó o caducó. Solicita uno nuevo.": "The link has been used or expired. Request a new one.",
  "La recuperación por correo no está disponible.": "Email recovery is not available.",
  "El proveedor de IA aún no está configurado.": "The AI provider is not configured yet.",
  "No pudimos generar tu diagnóstico y tu ruta. Inténtalo de nuevo.": "Could not create your assessment and path. Please try again.",
  "Demasiadas sesiones nuevas. Espera un minuto.": "Too many new sessions. Please wait a minute.",
  "Demasiadas peticiones seguidas. Espera un minuto.": "Too many requests. Please wait a minute.",
  "No pudimos completar la solicitud.": "Could not complete the request.",
};
export function translateError(message: string, locale: Language) {
  return locale === "en" ? (errors[message] ?? "Something went wrong. Please try again.") : message;
}
