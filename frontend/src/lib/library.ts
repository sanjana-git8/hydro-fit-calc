import { useEffect, useState } from "react";
import { HEAD_FIELDS, STARTER_HEADS, uid } from "@/lib/fitting";
import type { Head, HeadNumKey } from "@/lib/fitting";

// "My Shapes & Heads" — stored only on this device (localStorage) with JSON export/import.
export interface Library {
  bodies: unknown[]; // Preserve legacy backup data without exposing retired body controls.
  heads: Head[];
}

const KEY = "rew-shapes-heads-v1";

export const defaultLibrary = (): Library => ({
  bodies: [],
  heads: STARTER_HEADS.map((h) => ({ ...h })),
});

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** Validates untrusted JSON (localStorage or an imported backup file). */
export function parseLibrary(raw: unknown): Library | null {
  if (!isObj(raw) || !Array.isArray(raw.bodies) || !Array.isArray(raw.heads)) return null;
  const bodies = raw.bodies;
  const heads: Head[] = raw.heads.filter(isObj).flatMap((h) => {
    if (typeof h.name !== "string") return [];
    const nums = Object.fromEntries(HEAD_FIELDS.map((f) => [f.key, num(h[f.key])])) as Record<HeadNumKey, number>;
    return [{
      id: typeof h.id === "string" ? h.id : uid(),
      name: h.name,
      style: h.style === "swivel" ? "swivel" : "male",
      ...nums,
    }];
  });
  return { bodies, heads };
}

function load(): Library {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored) return parseLibrary(JSON.parse(stored)) ?? defaultLibrary();
  } catch {
    /* corrupted storage → starter data */
  }
  return defaultLibrary();
}

export function useLibrary() {
  const [lib, setLib] = useState<Library>(load);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(lib));
  }, [lib]);
  return { lib, setLib };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
