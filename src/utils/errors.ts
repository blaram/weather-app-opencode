export class AppError extends Error {
  override name = "AppError";
}

export function errorMessage(error: unknown): string {
  if (error instanceof AppError) return error.message;

  return "Ocurrió un error inesperado. Intenta de nuevo.";
}
