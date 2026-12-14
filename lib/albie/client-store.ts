"use client";

/**
 * The Albie demo runs entirely in the visitor's browser. Each visitor gets their own
 * sample wedding and sample supplier, kept in localStorage, and can reset them.
 * Nothing is sent to a server, so the staging preview needs no database keys.
 */
import { useSyncExternalStore } from "react";
import { processDue } from "./booking";
import type { Store } from "./types";
import { createSupplier } from "./vendor";
import { createWedding, type WeddingStore } from "./wedding";

export type World = {
  version: 3;
  createdAt: string;
  wedding: WeddingStore;
  supplier: Store;
};

const KEY = "albie-demo-v3";
let world: World | null = null;
const listeners = new Set<() => void>();

function fresh(): World {
  const now = new Date();
  const supplier = createSupplier(now);
  processDue(supplier, now);
  return { version: 3, createdAt: now.toISOString(), wedding: createWedding(now), supplier };
}

function load(): World {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as World;
      if (parsed?.version === 3 && parsed.wedding && parsed.supplier?.vendor) {
        processDue(parsed.supplier, new Date());
        return parsed;
      }
    }
  } catch {
    // Storage can be blocked or full; fall back to a fresh demo for this visit.
  }
  return fresh();
}

function save() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(world));
  } catch {
    // The demo still works for this visit without storage.
  }
}

function emit() {
  for (const listener of listeners) listener();
}

export function getWorld(): World {
  if (!world) {
    world = load();
    save();
  }
  return world;
}

/** Change the demo. Every change goes through here so it's saved and the page redraws. */
export function update<T>(fn: (current: World) => T): T {
  const current = getWorld();
  const result = fn(current);
  world = { ...current };
  save();
  emit();
  return result;
}

export function resetWorld() {
  world = fresh();
  save();
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    world = load();
    emit();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The demo state, or null while the page is being rendered on the server. */
export function useWorld(): World | null {
  return useSyncExternalStore(subscribe, getWorld, () => null);
}
