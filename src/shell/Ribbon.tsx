import { useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, ClipboardPaste, Copy, FilePlus2, FileText, FolderOpen, Gauge, Pencil, Plus, Redo2, Save, SaveAll, Sun, Trash2, Undo2, ArrowDown, FileDown, ClipboardList } from 'lucide-react';
import type { MvSideRibbon } from '../components/mvRibbon';

export type ShellTab = 'project' | 'mv' | 'documents';
export interface ShellActions {
  newProject(): void; open(): void; save(): void; saveAs(): void; sample(): void;
  undo?: () => void; redo?: () => void; theme(): void;
  report(): void; reportDetails(): void;
  importDemand(): void; editDemand(): void; exportSupply(): void;
}

type Tool = { label: string; icon: typeof Save; title: string; onClick?: () => void };

function Group({ caption, tools }: { caption: string; tools: Tool[] }) {
  return (
    <div className="ribbon-group">
      <div className="ribbon-group-btns">{tools.map((t) => <button key={t.label} type="button" title={t.title} disabled={!t.onClick} onClick={t.onClick}><t.icon size={18} strokeWidth={1.6} aria-hidden /><span>{t.label}</span></button>)}</div>
      <span className="ribbon-caption">{caption}</span>
    </div>
  );
}

export function Ribbon({ tab, onTab, a, mv }: { tab: ShellTab; onTab: (t: ShellTab) => void; a: ShellActions; mv?: MvSideRibbon }) {
  const [adding, setAdding] = useState(false);
  const steps: Tool[] = [
    { label: 'Undo', icon: Undo2, title: 'Undo', onClick: a.undo },
    { label: 'Redo', icon: Redo2, title: 'Redo', onClick: a.redo }
  ];
  const link: Tool[] = [
    { label: 'Import LV demand', icon: ArrowDownToLine, title: 'Open a demand file from LV Design Studio and review it', onClick: a.importDemand },
    { label: 'Transformer demand', icon: Gauge, title: 'See or type the demand on each transformer', onClick: a.editDemand },
    { label: 'Export MV supply', icon: ArrowUpFromLine, title: 'Write what supplies each transformer, for LV Design Studio', onClick: a.exportSupply }
  ];
  const blocked = mv?.editBlock ?? mv?.rowBlock;
  return (
    <div className="ribbon">
      <div className="ribbon-tabs" role="tablist" aria-label="Ribbon">
        {([['project', 'Project'], ['mv', 'MV side'], ['documents', 'Documents']] as const).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => onTab(id)}>{label}</button>)}
      </div>
      <div className="ribbon-tools">
        {tab === 'project' ? <Group caption="Project" tools={[
          { label: 'New', icon: FilePlus2, title: 'New project', onClick: a.newProject },
          { label: 'Open', icon: FolderOpen, title: 'Open a project', onClick: a.open },
          { label: 'Save', icon: Save, title: 'Save', onClick: a.save },
          { label: 'Save as', icon: SaveAll, title: 'Save as', onClick: a.saveAs },
          { label: 'Sample', icon: FileText, title: 'Open the open ring sample', onClick: a.sample },
          { label: 'Theme', icon: Sun, title: 'Dark or light', onClick: a.theme }
        ]} /> : tab === 'documents' ? <Group caption="Design report" tools={[
          { label: 'Design report', icon: FileDown, title: 'Save the MV network design report as a PDF', onClick: a.report },
          { label: 'Report details', icon: ClipboardList, title: 'Client, document number, names and revision printed on the report', onClick: a.reportDetails }
        ]} /> : <>
          <Group caption="Rows" tools={[
            { label: mv?.add.label ?? 'Add', icon: Plus, title: mv?.add.title ?? 'Add', onClick: mv && (() => (mv.add.menu ? setAdding((v) => !v) : mv.onAdd())) },
            ...(adding ? mv?.add.menu?.map((m) => ({ label: m.label, icon: Plus, title: m.title, onClick: () => { setAdding(false); mv.onAdd(m.kind); } })) ?? [] : []),
            { label: 'Fill down', icon: ArrowDown, title: 'Fill the selected cells down', onClick: mv && (() => mv.onFillDown()) },
            { label: 'Edit', icon: Pencil, title: blocked ?? `Edit ${mv?.row ?? 'the row'}`, onClick: mv && !blocked ? () => mv.onEditRow() : undefined },
            { label: 'Delete', icon: Trash2, title: blocked ?? `Delete ${mv?.row ?? 'the row'}`, onClick: mv && !mv.rowBlock ? () => mv.onDeleteRow() : undefined }
          ]} />
          <Group caption="Copy and undo" tools={[
            { label: 'Copy', icon: Copy, title: 'Copy the selected cells', onClick: mv && (() => mv.onCopy()) },
            { label: 'Paste', icon: ClipboardPaste, title: 'Paste', onClick: mv && (() => mv.onPaste()) }
          ]} />
        </>}
        <Group caption="Undo" tools={steps} />
        <Group caption="LV link" tools={link} />
      </div>
    </div>
  );
}
