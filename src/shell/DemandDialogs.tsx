import { useState } from 'react';
import { Modal } from '../components/ui';
import type { LvDemandPackage } from '../exchange/mvBridge';
import type { Project } from '../types';
import { fmtFixed } from '../util/format';
import { applyDemand, demandChanges, demandRows, setDemand, TYPED } from './demand';

/** Review of an LV demand package: nothing changes until accepted. */
export function ImportDemandDialog({ project, pkg, onClose, onAccept }: { project: Project; pkg: LvDemandPackage; onClose: () => void; onAccept: (next: Project, message: string) => void }) {
  const { changes, unchanged, missing } = demandChanges(project, pkg);
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const accepted = new Set(changes.map((c) => c.boardId).filter((id) => !off.has(id)));
  const toggle = (id: string) => setOff((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const pair = (v: { now?: number; next: number }) => (v.now === undefined ? fmtFixed(v.next) : Math.abs(v.now - v.next) > 0.5 ? <>{fmtFixed(v.now)} → <b>{fmtFixed(v.next)}</b></> : fmtFixed(v.next));
  return (
    <Modal onClose={onClose} label="Import LV demand" style={{ maxWidth: 760 }} closeOnBackdrop={false}>
      <h3>Import LV demand</h3>
      <p className="m">From LV Design Studio, project “{pkg.projectName}”. {pkg.transformers.length} transformers, {changes.length} changes. An accepted transformer's loads here are replaced by the one LV figure.</p>
      {changes.length > 0 && <table>
        <thead><tr><th>Accept</th><th>Transformer</th><th>Substation</th><th>Rating (kVA)</th><th>Demand (kVA)</th></tr></thead>
        <tbody>{changes.map((c) => <tr key={c.boardId}>
          <td><input type="checkbox" aria-label={`Accept ${c.tag}`} checked={!off.has(c.boardId)} onChange={() => toggle(c.boardId)} /></td>
          <td>{c.tag}{c.isNew ? ' (new)' : ''}</td><td>{c.substation}</td><td>{pair(c.kva)}</td><td>{pair(c.demandKva)}</td>
        </tr>)}</tbody>
      </table>}
      <p className="m">{unchanged} unchanged.{missing > 0 ? ` ${missing} here are not in the file and stay as they are.` : ''}</p>
      <div className="modal-actions">
        <button type="button" className="chip" onClick={onClose}>Cancel</button>
        <button type="button" className="chip primary" disabled={!accepted.size} onClick={() => onAccept(applyDemand(project, pkg, accepted), `Accepted LV demand for ${accepted.size} transformers (undo with ⌘Z)`)}>Accept {accepted.size} changes</button>
      </div>
    </Modal>
  );
}

/** Every transformer's demand, where it came from, and typing it in for work without LV Design Studio. */
export function DemandDialog({ project, onClose, onApply }: { project: Project; onClose: () => void; onApply: (next: Project, message: string) => void }) {
  const rows = demandRows(project);
  const [typed, setTyped] = useState<Record<string, { kw: string; pf: string }>>({});
  const shown = (id: string, kw: number, kvar: number) => typed[id] ?? { kw: String(+kw.toFixed(1)), pf: String(+(kw > 0 ? kw / Math.hypot(kw, kvar) : 0.9).toFixed(2)) };
  const valid = Object.values(typed).every((v) => v.kw.trim() !== '' && Number(v.kw) >= 0 && Number(v.pf) > 0 && Number(v.pf) <= 1);
  const apply = () => {
    const next = Object.entries(typed).reduce((p, [id, v]) => setDemand(p, id, Number(v.kw), Number(v.kw) * Math.tan(Math.acos(Number(v.pf))), TYPED), project);
    onApply(next, `Set the demand of ${Object.keys(typed).length} transformers (undo with ⌘Z)`);
  };
  return (
    <Modal onClose={onClose} label="Transformer demand" style={{ maxWidth: 760 }} closeOnBackdrop={false}>
      <h3>Transformer demand</h3>
      <p className="m">{rows.length ? 'Type a demand to replace a transformer\'s loads with that figure.' : 'Add a transformer first.'}</p>
      {rows.length > 0 && <table>
        <thead><tr><th>Transformer</th><th>Substation</th><th>Rating (kVA)</th><th>Demand (kW)</th><th>Power factor</th><th>Demand from</th></tr></thead>
        <tbody>{rows.map((r) => {
          const v = shown(r.boardId, r.kw, r.kvar);
          const set = (patch: Partial<typeof v>) => setTyped((t) => ({ ...t, [r.boardId]: { ...v, ...patch } }));
          return <tr key={r.boardId}>
            <td>{r.tag}</td><td>{r.substation}</td><td>{fmtFixed(r.kva)}</td>
            <td><input className="bi-num" aria-label={`${r.tag} demand kW`} value={v.kw} onChange={(e) => set({ kw: e.target.value })} /></td>
            <td><input className="bi-num" aria-label={`${r.tag} power factor`} value={v.pf} onChange={(e) => set({ pf: e.target.value })} /></td>
            <td>{typed[r.boardId] ? TYPED : r.from}</td>
          </tr>;
        })}</tbody>
      </table>}
      <div className="modal-actions">
        <button type="button" className="chip" onClick={onClose}>Cancel</button>
        <button type="button" className="chip primary" disabled={!valid || !Object.keys(typed).length} onClick={apply}>Apply</button>
      </div>
    </Modal>
  );
}
