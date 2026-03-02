export interface AppConfig {
  port: number;
  databasePath: string;
  maxBoardDepth: number;
  allowedOrigins: string[];
}

const DEFAULT_ALLOWED_ORIGINS = [
  "http://localhost:3000",
  "http://frontend:3000",
];

export const loadConfig = (env: NodeJS.ProcessEnv = process.env): AppConfig => {
  const parsedPort = Number(env.PORT ?? 3001);
  const parsedMaxDepth = Number(env.MAX_BOARD_DEPTH ?? 10);
  const configuredOrigins = (env.ALLOWED_ORIGINS ?? DEFAULT_ALLOWED_ORIGINS.join(","))
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    port: Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 3001,
    databasePath: env.BOARD_DB_PATH?.trim() || "./data/boards.db",
    maxBoardDepth:
      Number.isInteger(parsedMaxDepth) && parsedMaxDepth > 0
        ? parsedMaxDepth
        : 10,
    allowedOrigins:
      configuredOrigins.length > 0 ? configuredOrigins : DEFAULT_ALLOWED_ORIGINS,
  };
};
