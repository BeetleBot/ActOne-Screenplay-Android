export const logger = {
  warn(scope: string, message: string, error?: unknown) { console.warn(`[${scope}] ${message}`, error); },
};
