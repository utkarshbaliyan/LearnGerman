"use client";

import { browserSession } from "./browser-session";

const STORAGE_KEY = "leselaut:exam-guest";
const TOKEN_PATTERN = /^[0-9a-f]{32}$/;
let memoryToken = "";

function guestToken() {
  if (memoryToken) return memoryToken;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && TOKEN_PATTERN.test(stored)) {
      memoryToken = stored;
      return stored;
    }
  } catch { /* storage may be unavailable */ }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const token = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  memoryToken = token;
  try { window.localStorage.setItem(STORAGE_KEY, token); } catch { /* keep the in-memory token */ }
  return token;
}

/** Mock-exam requests use the signed-in account when available, otherwise a browser-scoped guest token. */
export async function examFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const signal = init.signal ?? AbortSignal.timeout(20_000);
  const headers = new Headers(init.headers);
  let session = null;
  try {
    session = await browserSession(signal);
  } catch { /* fall back to guest access */ }
  if (session?.access_token) headers.set("authorization", `Bearer ${session.access_token}`);
  else headers.set("x-exam-guest", guestToken());
  signal.throwIfAborted();
  return fetch(input, { ...init, headers, signal, credentials: "same-origin" });
}
