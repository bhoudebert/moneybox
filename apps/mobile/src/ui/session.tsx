import { useFocusEffect } from "expo-router";
import { createContext, useCallback, useContext, useState } from "react";
import { ApiError, message, request, type Session } from "../core/api.ts";
import { API_URL } from "./config.ts";

type Api = {
  get: <T>(path: string) => Promise<T>;
  post: <T>(path: string, body?: unknown, key?: string) => Promise<T>;
};

type Value = { session: Session; api: Api; signOut: () => void };

const Context = createContext<Value | null>(null);
export const SessionProvider = Context.Provider;

export function useSession(): Value {
  const value = useContext(Context);
  if (!value) throw new Error("no session");
  return value;
}

/** A revoked device is signed out by the first refusal. */
export function makeApi({ token }: Session, signOut: () => void): Api {
  const call = async <T,>(
    method: "GET" | "POST",
    path: string,
    body?: unknown,
    key?: string,
  ): Promise<T> => {
    try {
      const headers: Record<string, string> = key ? { "idempotency-key": key } : {};
      return await request<T>(API_URL, method, path, { token, body, headers });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) signOut();
      throw error;
    }
  };
  return {
    get: (path) => call("GET", path),
    post: (path, body, key) => call("POST", path, body, key),
  };
}

/** Loads on every focus of the screen. `load` must be stable (useCallback). */
export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await load());
      setError("");
    } catch (e) {
      setError(message(e));
    } finally {
      setLoading(false);
    }
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  return { data, error, loading, reload };
}
