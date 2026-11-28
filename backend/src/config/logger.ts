type Level = "debug" | "info" | "warn" | "error" | "silent";

const LEVELS: Record<Level, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

function currentLevel(): Level {
  const raw = (process.env.LOG_LEVEL ?? "info") as Level;
  return raw in LEVELS ? raw : "info";
}

function write(level: Exclude<Level, "silent">, message: string, meta?: Record<string, unknown>) {
  if (LEVELS[level] < LEVELS[currentLevel()]) return;
  const payload = {
    ts: new Date().toISOString(),
    level,
    message,
    ...(meta ?? {}),
  };
  const line = JSON.stringify(payload);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  debug: (msg: string, meta?: Record<string, unknown>) => write("debug", msg, meta),
  info: (msg: string, meta?: Record<string, unknown>) => write("info", msg, meta),
  warn: (msg: string, meta?: Record<string, unknown>) => write("warn", msg, meta),
  error: (msg: string, meta?: Record<string, unknown>) => write("error", msg, meta),
};
