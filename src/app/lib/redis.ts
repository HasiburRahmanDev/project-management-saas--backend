import { createClient } from "redis";
import config from "../config";

export const redisClient = createClient({
  username: config.redis_user,
  password: config.redis_password,
  socket: {
    host: config.redis_host,
    port: Number(config.redis_port),
    // keep retrying with capped backoff; returning false would close the
    // client permanently and every later command would fail with
    // "The client is closed" until the server restarts
    reconnectStrategy: (retries) => Math.min(retries * 500, 5000),
  },
});

// without a listener, a redis "error" event crashes the whole process.
// log only the first error of an outage so retries don't flood the console
let redisErrorLogged = false;
redisClient.on("error", (error) => {
  if (!redisErrorLogged) {
    console.log("Redis error:", error.message);
    redisErrorLogged = true;
  }
});
redisClient.on("ready", () => {
  redisErrorLogged = false;
});

let connecting: Promise<unknown> | null = null;

// returns a connected client, (re)connecting if startup failed or the
// client was closed; concurrent callers share one connect attempt
export const getRedisClient = async () => {
  if (!redisClient.isOpen) {
    connecting ??= redisClient.connect().finally(() => {
      connecting = null;
    });
    await connecting;
  }
  return redisClient;
};
