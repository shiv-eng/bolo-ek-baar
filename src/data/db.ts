// IndexedDB access through `idb`. Stores: visits, beneficiaries, meta.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Beneficiary, Visit } from './schema';
import { materialiseSeed } from './seed';
import type { VisitStore } from '../engine/driver';

interface BoloDB extends DBSchema {
  visits: { key: string; value: Visit };
  beneficiaries: { key: string; value: Beneficiary };
  meta: { key: string; value: unknown };
}

let dbp: Promise<IDBPDatabase<BoloDB>> | null = null;
function db() {
  dbp ??= openDB<BoloDB>('bolo-ek-baar', 1, {
    upgrade(d) {
      d.createObjectStore('visits', { keyPath: 'id' });
      d.createObjectStore('beneficiaries', { keyPath: 'id' });
      d.createObjectStore('meta');
    },
  });
  return dbp;
}

/** First run: write the fictional seed with due dates relative to today. */
export async function ensureSeeded(today: string): Promise<void> {
  const d = await db();
  if (await d.get('meta', 'seededOn')) return;
  await writeSeed(today);
}

async function writeSeed(today: string) {
  const d = await db();
  const tx = d.transaction(['beneficiaries', 'meta'], 'readwrite');
  await tx.objectStore('beneficiaries').clear();
  for (const b of materialiseSeed(today)) await tx.objectStore('beneficiaries').put(b);
  await tx.objectStore('meta').put(today, 'seededOn');
  await tx.done;
}

/** "Load demo data": reset to the seed with no visits. */
export async function resetDemo(today: string): Promise<void> {
  const d = await db();
  await d.clear('visits');
  await writeSeed(today);
}

export async function getBeneficiaries(): Promise<Beneficiary[]> {
  const all = await (await db()).getAll('beneficiaries');
  return all.sort((a, b) => a.id.localeCompare(b.id));
}

export async function getVisits(): Promise<Visit[]> {
  const all = await (await db()).getAll('visits');
  return all.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await (await db()).get('meta', key)) as T | undefined;
}
export async function setMeta(key: string, value: unknown) {
  await (await db()).put('meta', value, key);
}

/** VisitStore over IndexedDB, with an in-memory copy so `lastSaved()` stays synchronous. */
export class IdbVisitStore implements VisitStore {
  visits: Visit[] = [];
  onChange: () => void = () => {};

  async load() {
    this.visits = await getVisits();
    this.onChange();
  }

  async save(v: Visit) {
    await (await db()).put('visits', v);
    const i = this.visits.findIndex((x) => x.id === v.id);
    if (i >= 0) this.visits[i] = v;
    else this.visits.push(v);
    this.onChange();
  }

  async deleteLast() {
    const last = this.lastSaved();
    if (!last) return;
    await (await db()).delete('visits', last.id);
    this.visits = this.visits.filter((v) => v.id !== last.id);
    this.onChange();
  }

  /** Remove a draft. Never removes a confirmed entry. */
  async discard(id: string) {
    const v = this.visits.find((x) => x.id === id);
    if (!v || v.status !== 'draft') return;
    await (await db()).delete('visits', id);
    this.visits = this.visits.filter((x) => x.id !== id);
    this.onChange();
  }

  lastSaved(): Visit | undefined {
    const saved = this.visits.filter((v) => v.status === 'saved').sort((a, b) => a.created_at.localeCompare(b.created_at));
    return saved[saved.length - 1];
  }
}
