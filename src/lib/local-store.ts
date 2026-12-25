/** Valor JSON en `localStorage`, apto para `useSyncExternalStore` y sincronizado entre pestañas. */
export function createLocalStore<T>(key: string, parse: (raw: string | null) => T) {
  const listeners = new Set<() => void>();
  let cache: { raw: string | null; value: T } | undefined;

  // La misma referencia mientras no cambie el texto guardado.
  function read(): T {
    const raw = localStorage.getItem(key);
    if (!cache || raw !== cache.raw) cache = { raw, value: parse(raw) };
    return cache.value;
  }

  function write(value: T) {
    localStorage.setItem(key, JSON.stringify(value));
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    window.addEventListener("storage", listener);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", listener);
    };
  }

  return { read, write, subscribe };
}
