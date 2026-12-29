import { boardTotals } from '../calc/summary';
import type { LvDemandPackage } from '../exchange/mvBridge';
import { boardAndDescendants } from '../model/edit';
import { mainBoards, txTags } from '../model/transformers';
import type { Board, Feeder, Project } from '../types';

/** Transformer demand in MV Design Studio: typed here, or taken from an LV Design Studio 'lv-demand' package. Either way
 * it is held as one load on the transformer's main board, so every existing MV calculation reads it unchanged. */

export interface DemandRow { boardId: string; tag: string; substation: string; kva: number; impedancePct?: number; kw: number; kvar: number; from: string }

const demandId = (boardId: string) => `${boardId}-DEMAND`;
export const TYPED = 'Typed demand';
export const fromLv = (date: string) => `LV demand ${date}`;

export function demandRows(project: Project): DemandRow[] {
  const tags = txTags(project);
  return mainBoards(project).filter((b) => b.sourceKva).map((b) => {
    const t = boardTotals(project, b.id);
    const own = project.feeders.find((f) => f.id === demandId(b.id));
    return { boardId: b.id, tag: tags.get(b.id) ?? b.id, substation: b.substation ?? '', kva: b.sourceKva!, impedancePct: b.sourceImpedancePct, kw: t.demandKw, kvar: t.demandKvar, from: own?.name ?? 'Project loads' };
  });
}

/** Replaces whatever loads a transformer's main board (and the panels below it) with one demand load. */
export function setDemand(project: Project, boardId: string, kw: number, kvar: number, from: string): Project {
  const under = new Set(boardAndDescendants(project, boardId));
  const feeders = project.feeders.filter((f) => !under.has(f.boardId));
  const boards = project.boards.filter((b) => b.id === boardId || !under.has(b.id));
  if (kw > 0) {
    const load: Feeder = {
      id: demandId(boardId), boardId, name: from, loadKw: kw, demandFactor: 1, powerFactor: kw / Math.hypot(kw, kvar), loadType: 'general',
      lengthM: 1, cableCsaMm2: 240, cores: 4, breakerRatingA: 400, breakerIcuKa: 50
    };
    feeders.push(load);
  }
  return { ...project, boards, feeders };
}

export interface DemandChange {
  boardId: string; tag: string; substation: string; isNew: boolean;
  kva: { now?: number; next: number }; demandKva: { now?: number; next: number };
}

const changed = (a: number | undefined, b: number) => a === undefined || Math.abs(a - b) > 0.5;

/** What a package would change, and how many transformers it leaves alone or does not mention. */
export function demandChanges(project: Project, pkg: LvDemandPackage): { changes: DemandChange[]; unchanged: number; missing: number } {
  const rows = new Map(demandRows(project).map((r) => [r.boardId, r]));
  const changes = pkg.transformers.flatMap((t) => {
    const r = rows.get(t.boardId);
    const next = Math.hypot(t.demandKw, t.demandKvar), now = r && Math.hypot(r.kw, r.kvar);
    if (r && !changed(r.kva, t.kva) && !changed(now, next) && (t.impedancePct === undefined || t.impedancePct === r.impedancePct)) return [];
    return [{ boardId: t.boardId, tag: t.tag ?? t.boardId, substation: t.substation ?? r?.substation ?? '', isNew: !r, kva: { now: r?.kva, next: t.kva }, demandKva: { now, next } }];
  });
  const sent = new Set(pkg.transformers.map((t) => t.boardId));
  return { changes, unchanged: pkg.transformers.length - changes.length, missing: [...rows.keys()].filter((id) => !sent.has(id)).length };
}

export function applyDemand(project: Project, pkg: LvDemandPackage, accepted: ReadonlySet<string>): Project {
  const date = pkg.exportedAt.slice(0, 10);
  return pkg.transformers.filter((t) => accepted.has(t.boardId)).reduce((p, t) => {
    const patch = { sourceKva: t.kva, ...(t.impedancePct ? { sourceImpedancePct: t.impedancePct } : {}) };
    const existing = p.boards.find((b) => b.id === t.boardId);
    const added: Board = { id: t.boardId, name: t.name || t.boardId, kind: 'MDB', sourceImpedancePct: 6, ...patch, ...(t.substation ? { substation: t.substation } : {}), ...(t.rmu ? { rmu: t.rmu } : {}), ratedCurrentA: 1600, busbarMaterial: 'copper', location: '', ipRating: '' };
    const boards = existing ? p.boards.map((b) => (b.id === t.boardId ? { ...b, ...patch } : b)) : [...p.boards, added];
    return setDemand({ ...p, boards }, t.boardId, t.demandKw, t.demandKvar, fromLv(date));
  }, project);
}
