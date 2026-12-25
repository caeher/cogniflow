import { demoClient } from "./demo-client";
import { httpClient } from "./http-client";

export { LearningClientError } from "./types";

/** Por defecto se usa la API. `demo` muestra los perfiles A y B sin guardar nada. */
export const isDemo = process.env.NEXT_PUBLIC_LEARNING_BACKEND === "demo";
export const learningClient = isDemo ? demoClient : httpClient;
