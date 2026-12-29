import { describe, expect, it } from 'vitest';
import { buildLvDemand, buildMvSupply } from '../exchange/mvBridge';
import { mvSamples } from '../model/mvSamples';
import { applyDemand, demandChanges, demandRows, setDemand, TYPED } from './demand';
import { readProject, writeProject } from './projectFile';

const AT = '2026-12-29T00:00:00Z';
const ring = () => mvSamples()[1].project;

describe('transformer demand', () => {
  it('changes nothing when LV sends what is already here', () => {
    const p = ring();
    expect(demandChanges(p, buildLvDemand(p, AT))).toMatchObject({ changes: [], unchanged: 20, missing: 0 });
  });

  it('takes accepted LV figures and leaves the others', () => {
    const p = ring(), pkg = buildLvDemand(p, AT);
    const [a, b] = pkg.transformers;
    const sent = { ...pkg, transformers: [{ ...a, kva: 1500, demandKw: 900, demandKvar: 300 }, { ...b, demandKw: 100, demandKvar: 0 }, ...pkg.transformers.slice(2)] };
    expect(demandChanges(p, sent).changes.map((c) => c.boardId)).toEqual([a.boardId, b.boardId]);
    const next = applyDemand(p, sent, new Set([a.boardId]));
    const rows = demandRows(next);
    expect(rows[0]).toMatchObject({ kva: 1500, from: 'LV demand 2026-12-29' });
    expect(rows[0].kw).toBeCloseTo(900, 6);
    expect(rows[0].kvar).toBeCloseTo(300, 6);
    expect(rows[1]).toEqual(demandRows(p)[1]);
  });

  it('holds a typed demand, and keeps it through save and open', () => {
    const p = ring(), id = demandRows(p)[0].boardId;
    const saved = readProject(writeProject(setDemand(p, id, 400, 100, TYPED)), 'x.mvds');
    expect(demandRows(saved)[0]).toMatchObject({ from: TYPED, kw: 400 });
    expect(demandRows(saved)[0].kvar).toBeCloseTo(100, 6);
    expect(buildMvSupply(saved, AT).transformers).toHaveLength(20);
  });
});
