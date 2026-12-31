export interface Section { rod: boolean; shelves: number; drawers: number }
export interface Design {
  width: number; height: number; depth: number; doors: string; material: string; finish: string; tone: string;
  thickShelves: boolean; softClose: boolean; sections: Section[]; address: string; floor: number | null; elevator: boolean;
  targetDate: string; budget: number | null; budgetUnknown: boolean; notes: string;
}
export type Action =
  | { type: 'set'; patch: Partial<Design> }
  | { type: 'sectionCount'; count: number }
  | { type: 'section'; index: number; patch: Partial<Section> };
export interface Geometry {
  width: number; height: number; depth: number; innerHeight: number; innerDepth: number; sectionWidth: number; doorCount: number;
  doorWidth: number; board: number; shelfBoard: number; drawerSpace: number; slidingDepth: number;
  sections: { rodAt: number | null; shelvesAt: number[]; drawersAt: number[]; fits: boolean }[];
}
export interface Issue { code: string; level: 'block' | 'warn'; message: string; fixes: { label: string; action: Action }[] }
export interface Drawing { design: Design; geometry: Geometry; issues: Issue[]; range: { low: number; high: number } | null; missing: string[] }
export interface CatalogModel extends Pick<Drawing, 'design' | 'geometry' | 'range'> { id: string; name: string; blurb: string }
export type Status = 'draft' | 'waiting' | 'sent' | 'changes' | 'approved' | 'rejected';
export interface CustomerProject extends Drawing { name: string; status: Status; consent: boolean; callAsked: boolean; voice: boolean; total: number | null; note: string; hasPhoto: boolean; noa: boolean }
export interface Proposal extends Drawing { reason: string; patch: Partial<Design> }
export interface Line { label: string; qty: number; unitPrice: number | null; total: number }
export interface OwnerProject extends Drawing {
  id: string; token: string; name: string; phone: string; status: Status; margin_pct: number | null; vat_pct: number | null; total: number | null;
  owner_note: string; customer_note: string; measure_request: string; call_reason: string; waiting_since: string | null; updated_at: string;
  talks: { started_at: string; transcript: { who: 'me' | 'agent'; text: string }[] }[];
  hasPhoto: boolean; lines: Line[] | null; sums: { cost: number; profit: number; vat: number; total: number } | null; gap: number | null;
}
export interface QueueRow { id: string; name: string; status: Status; call_reason: string; waiting_since: string | null; created_at: string; width: number; status_since: string; status_since_estimated: boolean }
export interface Setting { key: string; label: string; unit: string; value: number | null }

export class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); } }

export async function api<T>(method: 'GET' | 'POST' | 'PUT', path: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch('/api' + path, { method, ...(method !== 'GET' && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) }) });
  } catch { throw new ApiError('אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.', 0); }
  const data = await r.json().catch(() => null);
  if (!r.ok || data === null) throw new ApiError(data?.error ?? 'השרת לא זמין כרגע. נסו שוב בעוד רגע.', r.status);
  return data as T;
}
