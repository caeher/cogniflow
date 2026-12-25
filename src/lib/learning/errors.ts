/** Error previsto, con un mensaje apto para el cliente. La API lo traduce a su código HTTP. */
export class RequestError extends Error {
  constructor(
    readonly status: 400 | 401 | 404 | 409 | 429 | 503,
    message: string,
  ) {
    super(message);
    this.name = "RequestError";
  }
}
