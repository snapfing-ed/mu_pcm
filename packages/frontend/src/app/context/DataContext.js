"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { getApps } from "firebase/app";
import { getAuth } from "firebase/auth";

const API = process.env.NEXT_PUBLIC_API_URL || '';
const CACHE_PREFIX = "mupcm_cache_v1_";

function readCache(key) {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCache(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignore quota errors on private browsing
  }
}

function sanitiseError(raw) {
  if (!raw || typeof raw !== "string") return "Something went wrong. Please try again.";
  const lower = raw.toLowerCase();
  if (
    lower.includes("oauth2") ||
    lower.includes("credential") ||
    lower.includes("initializeapp") ||
    lower.includes("google api") ||
    lower.includes("service account") ||
    lower.includes("private key")
  ) {
    return "The server is temporarily unavailable. Please try again in a moment.";
  }
  if (
    lower.includes("fetch failed") ||
    lower.includes("econnrefused") ||
    lower.includes("network") ||
    lower.includes("enotfound") ||
    lower.includes("abort")
  ) {
    return "Cannot reach the server. Check your connection and try again.";
  }
  if (lower.includes("auth/")) return raw;
  return raw;
}

async function authHeaders() {
  const requestHeaders = { "Content-Type": "application/json" };
  try {
    if (getApps().length) {
      const user = getAuth().currentUser;
      if (user) {
        const token = await user.getIdToken();
        requestHeaders.Authorization = `Bearer ${token}`;
      }
    }
  } catch (err) {
    console.warn("[authHeaders] token fetch failed:", err?.message || err);
  }
  return requestHeaders;
}

const emptyAbout = {
  mission: "", vision: "", history: "",
  address: "", email: "", phone: "",
  facebook: "", instagram: "",
};

const DataContext = createContext(null);

async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function requestJson(url, options = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), options.timeout || 12000);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: { ...(await authHeaders()), ...(options.headers || {}) },
    });
    const data = await readJson(res);

    if (!res.ok) {
      const raw = data?.error || data?.message || `Request failed (${res.status})`;
      return {
        ok: false,
        status: res.status,
        error: sanitiseError(raw),
        data,
      };
    }

    return { ok: true, status: res.status, data };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: sanitiseError(err.message || "Network error"),
      data: null,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

function hasFirebaseUser() {
  return getApps().length && getAuth().currentUser;
}

// ── useCollectionState (Stale-While-Revalidate) ───────────────────────────
function useCollectionState(key, { requiresAuthToLoad = false } = {}) {
  const [items, setItems]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");

  // Hydrate immediately from localStorage on client mount
  useEffect(() => {
    if (requiresAuthToLoad) return;
    const cached = readCache(key);
    if (Array.isArray(cached) && cached.length > 0) {
      setItems(cached);
      setLoading(false);
    }
  }, [key, requiresAuthToLoad]);

  const load = useCallback(async () => {
    try {
      if (requiresAuthToLoad && !hasFirebaseUser()) {
        setItems([]);
        setError("");
        setLoading(false);
        return { ok: true, skipped: true };
      }

      const cached = !requiresAuthToLoad ? readCache(key) : null;
      if (!cached || cached.length === 0) setLoading(true);

      const result = await requestJson(`${API}/api/${key}`);
      if (!result.ok) {
        console.warn(`[${key}] fetch failed:`, result.error);
        // Keep cached items visible on slow/offline networks instead of wiping UI
        if (!cached || cached.length === 0) {
          setError(result.error);
          setItems([]);
        }
        return result;
      }

      const fresh = Array.isArray(result.data) ? result.data : [];
      setError("");
      setItems(fresh);
      if (!requiresAuthToLoad) writeCache(key, fresh);
      return result;
    } catch (err) {
      const message = sanitiseError(err.message || "Unable to load items.");
      setError(message);
      return { ok: false, error: message };
    } finally {
      setLoading(false);
    }
  }, [key, requiresAuthToLoad]);

  useEffect(() => { load(); }, [load]);

  const add = useCallback(async (item) => {
    try {
      const result = await requestJson(`${API}/api/${key}`, {
        method: "POST",
        body: JSON.stringify(item),
      });
      if (!result.ok) return { ok: false, error: result.error || "Unable to add item." };
      const created = { ...item, id: result.data?.id };
      setItems((prev) => {
        const next = [created, ...prev];
        if (!requiresAuthToLoad) writeCache(key, next);
        return next;
      });
      await load();
      return { ok: true, item: created };
    } catch (err) {
      return { ok: false, error: sanitiseError(err.message) || "Unable to add item." };
    }
  }, [key, load, requiresAuthToLoad]);

  const update = useCallback(async (item) => {
    try {
      const { id, ...payload } = item;
      if (!id) return { ok: false, error: "Missing item id." };
      const result = await requestJson(`${API}/api/${key}/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      if (!result.ok) return { ok: false, error: result.error || "Unable to update item." };
      const updated = { ...payload, id };
      setItems((prev) => {
        const next = prev.map((x) => (x.id === id ? { ...x, ...updated } : x));
        if (!requiresAuthToLoad) writeCache(key, next);
        return next;
      });
      await load();
      return { ok: true, item: updated };
    } catch (err) {
      return { ok: false, error: sanitiseError(err.message) || "Unable to update item." };
    }
  }, [key, load, requiresAuthToLoad]);

  const remove = useCallback(async (id) => {
    try {
      if (!id) return { ok: false, error: "Missing item id." };
      const result = await requestJson(`${API}/api/${key}/${id}`, { method: "DELETE" });
      if (!result.ok) return { ok: false, error: result.error || "Unable to delete item." };
      setItems((prev) => {
        const next = prev.filter((x) => x.id !== id);
        if (!requiresAuthToLoad) writeCache(key, next);
        return next;
      });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: sanitiseError(err.message) || "Unable to delete item." };
    }
  }, [key, requiresAuthToLoad]);

  return { items, loading, error, load, add, update, remove };
}

// ── useAboutState (Stale-While-Revalidate) ────────────────────────────────
function useAboutState() {
  const [about, setAboutLocal] = useState(emptyAbout);
  const [loading, setLoading]  = useState(true);
  const [error, setError]      = useState("");

  useEffect(() => {
    const cached = readCache("about");
    if (cached && typeof cached === "object") {
      setAboutLocal({ ...emptyAbout, ...cached });
      setLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const cached = readCache("about");
      if (!cached) setLoading(true);
      setError("");
      const result = await requestJson(`${API}/api/about`);
      if (!result.ok) {
        if (!cached) setError(result.error);
        return result;
      }
      const next = { ...emptyAbout, ...(result.data || {}) };
      setAboutLocal(next);
      writeCache("about", next);
      return result;
    } catch (err) {
      const message = sanitiseError(err.message || "Unable to load about content.");
      setError(message);
      return { ok: false, error: message };
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const setAbout = useCallback(async (data) => {
    try {
      const result = await requestJson(`${API}/api/about`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
      if (!result.ok) return { ok: false, error: result.error || "Unable to update about content." };
      const next = { ...emptyAbout, ...data };
      setAboutLocal(next);
      writeCache("about", next);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: sanitiseError(err.message) || "Unable to update about content." };
    }
  }, []);

  return { about, setAbout, loading, error, load };
}

export function DataProvider({ children }) {
  const announcements = useCollectionState("announcements");
  const events        = useCollectionState("events");
  const journals      = useCollectionState("journals");
  const media         = useCollectionState("media");
  const heroes        = useCollectionState("heroes");
  const banners       = useCollectionState("banners");
  const groups        = useCollectionState("groups");
  const resources     = useCollectionState("resources");
  const prayers       = useCollectionState("prayers", { requiresAuthToLoad: true });
  const contacts      = useCollectionState("contacts", { requiresAuthToLoad: true });
  const aboutState    = useAboutState();
  const programming   = useCollectionState("programming", { requiresAuthToLoad: true });

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const reset = () => window.location.reload();

  return (
    <DataContext.Provider value={{
      reset,
      announcements, events, journals, media,
      heroes, banners, groups, resources, prayers, contacts,
      programming,
      about: aboutState.about,
      aboutState,
      setAbout: aboutState.setAbout,
    }}>
      {children}
    </DataContext.Provider>
  );
}

export const useAnnouncements = () => useContext(DataContext).announcements;
export const useEvents        = () => useContext(DataContext).events;
export const useJournals      = () => useContext(DataContext).journals;
export const useMedia         = () => useContext(DataContext).media;
export const useHeroes        = () => useContext(DataContext).heroes;
export const useGroups        = () => useContext(DataContext).groups;
export const useResources     = () => useContext(DataContext).resources;
export const usePrayers       = () => useContext(DataContext).prayers;
export const useContacts      = () => useContext(DataContext).contacts;
export const useBanners       = () => useContext(DataContext).banners;
export const useProgramming   = () => useContext(DataContext).programming;

export function useAbout() {
  const ctx = useContext(DataContext);
  return { about: ctx.about, setAbout: ctx.setAbout, aboutState: ctx.aboutState };
}

export function useData() {
  return useContext(DataContext);
}
