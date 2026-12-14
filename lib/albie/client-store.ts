"use client";

/**
 * The Albie demo runs entirely in the visitor's browser. Each visitor gets their own
 * sample wedding and sample supplier, kept in localStorage, and can reset them.
 * Nothing is sent to a server, so the staging preview needs no database keys.
 */
import { useSyncExternalStore } from "react";
import { processDue } from "./booking";
import type { Store, SupplierKind } from "./types";
import { createSupplier } from "./vendor";
import { SUPPLIER_ORDER } from "./vendor-profiles";
import { createWedding, type WeddingStore } from "./wedding";

export type World = {
  version: 4;
  createdAt: string;
  wedding: WeddingStore;
  suppliers: Record<SupplierKind, Store>;
  supplierKind: SupplierKind;
};

const KEY = "albie-demo-v4";
let world: World | null = null;
const listeners = new Set<() => void>();

function fresh(): World {
  const now = new Date();
  const suppliers = {} as Record<SupplierKind, Store>;
  for (const kind of SUPPLIER_ORDER) {
    suppliers[kind] = createSupplier(kind, now);
    processDue(suppliers[kind], now);
  }
  return { version: 4, createdAt: now.toISOString(), wedding: createWedding(now), suppliers, supplierKind: "venue" };
}

function load(): World {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as World;
      if (parsed?.version === 4 && parsed.wedding && SUPPLIER_ORDER.every((kind) => parsed.suppliers?.[kind]?.vendor)) {
        for (const kind of SUPPLIER_ORDER) processDue(parsed.suppliers[kind], new Date());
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

/** The supplier currently shown in the supplier demo. */
export function supplierOf(current: World) {
  return current.suppliers[current.supplierKind];
}
