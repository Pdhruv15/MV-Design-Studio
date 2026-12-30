import { useEffect, useMemo, useState } from 'react';
import MvSidePage from './components/MvSidePage';
import MvTree from './components/MvTree';
import type { MvSideRibbon } from './components/mvRibbon';
import { buildMvSupply, lvDemandPackage, type LvDemandPackage } from './exchange/mvBridge';
import { useHistory } from './model/history';
import { mvSamples } from './model/mvSamples';
import { mvDesignReportHtml } from './report/mvDesignReport';
import { ReportDetailsDialog } from './shell/ReportDetailsDialog';
import { DemandDialog, ImportDemandDialog } from './shell/DemandDialogs';
import { readProject, writeProject } from './shell/projectFile';
import { Ribbon, type ShellTab } from './shell/Ribbon';
import './shell/files';
import { applyTheme } from './theme/theme';
import { newProject, type Project } from './types';

export default function App() {
  const history = useHistory<Project>(useMemo(() => newProject('New project'), []));
  const project = history.value;
  const [file, setFile] = useState<string>();
  const [saved, setSaved] = useState<Project>(project);
  const [status, setStatus] = useState('');
  const [tab, setTab] = useState<ShellTab>('mv');
  const [mv, setMv] = useState<MvSideRibbon>();
  const [rmu, setRmu] = useState<string>();
  const [focus, setFocus] = useState<{ id: string; n: number }>();
  const [dialog, setDialog] = useState<'demand' | 'report' | LvDemandPackage>();
  const [light, setLight] = useState(false);
  const dirty = project !== saved;
  const files = window.mvds;

  useEffect(() => { applyTheme(light ? 'light' : 'dark'); }, [light]);
  useEffect(() => {
    if (!dirty) return;
    const hold = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', hold);
    return () => window.removeEventListener('beforeunload', hold);
  }, [dirty]);

  const change = (next: Project, message?: string) => {
    history.set(next, { step: true });
    if (message) setStatus(message);
  };
  const start = (next: Project, from: string | undefined, message: string) => {
    history.load(next);
    setSaved(next);
    setFile(from);
    setRmu(undefined);
    setFocus(undefined);
    setStatus(message);
  };
  const leave = () => !dirty || window.confirm('Discard the unsaved changes?');
  const attempt = async (what: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (e) {
      setStatus(`${what} failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  const needFiles = files ? undefined : () => setStatus('Files open and save only in the desktop app.');

  const save = (as: boolean) => needFiles ? needFiles() : void attempt('Save', async () => {
    const target = await files!.save({ kind: 'project', file: as ? undefined : file, suggested: `${project.name}.mvds`, text: writeProject(project) });
    if (!target) return;
    setFile(target);
    setSaved(project);
    setStatus('Saved');
  });
  const open = () => needFiles ? needFiles() : void attempt('Open', async () => {
    if (!leave()) return;
    const got = await files!.open('open');
    if (!got) return;
    // An LV project is opened as a copy: saving asks for a new MV file.
    start(readProject(got.text, got.file), got.file.endsWith('.mvds') ? got.file : undefined, 'Opened');
  });
  const importDemand = () => needFiles ? needFiles() : void attempt('Import', async () => {
    const got = await files!.open('package');
    if (!got) return;
    const pkg = lvDemandPackage.safeParse(JSON.parse(got.text));
    if (!pkg.success) throw new Error('this is not an LV demand file.');
    setDialog(pkg.data);
  });
  const exportSupply = () => needFiles ? needFiles() : void attempt('Export', async () => {
    const pkg = buildMvSupply(project);
    const target = await files!.save({ kind: 'package', suggested: `${project.name} - MV supply.json`, text: `${JSON.stringify(pkg, null, 1)}\n` });
    if (target) setStatus(pkg.notCovered.length ? `Exported MV supply. Not carried: ${pkg.notCovered.join(' ')}` : 'Exported MV supply');
  });

  const report = () => needFiles ? needFiles() : void attempt('Report', async () => {
    const target = await files!.pdf({ html: mvDesignReportHtml(project), suggested: `${project.name} - MV design report.pdf` });
    if (target) setStatus('Report saved');
  });

  return (
    <div className="app-root">
      <div className="top">
        <div className="brand"><div>MV Design Studio<small>Medium-voltage power design</small></div></div>
        <div className="crumb"><b>{project.name}</b>{dirty && <span className="dirty-dot" role="img" aria-label="Unsaved changes" />}</div>
        <div className="sp" />
        <span className="saved" role="status">{status}</span>
      </div>
      <Ribbon tab={tab} onTab={setTab} mv={mv} a={{
        newProject: () => { if (leave()) start(newProject('New project'), undefined, ''); },
        open, save: () => save(false), saveAs: () => save(true),
        sample: () => { if (leave()) start(mvSamples()[1].project, undefined, 'Opened the open ring sample'); },
        undo: history.canUndo ? history.undo : undefined, redo: history.canRedo ? history.redo : undefined,
        theme: () => setLight((v) => !v),
        report, reportDetails: () => setDialog('report'),
        importDemand, editDemand: () => setDialog('demand'), exportSupply
      }} />
      <div className="app">
        <MvTree project={project} onChange={(p) => change(p)} onStatus={setStatus} onPick={(id) => setFocus({ id, n: Date.now() })} />
        <main className="mid">
          <MvSidePage key={project.id} project={project} onChange={(p) => change(p)} onStatus={setStatus} onCreate={change} rmu={rmu} onRmu={setRmu} focus={focus} onFocus={setFocus} onRibbon={setMv} />
        </main>
      </div>
      {dialog === 'demand' && <DemandDialog project={project} onClose={() => setDialog(undefined)} onApply={(p, m) => { change(p, m); setDialog(undefined); }} />}
      {dialog === 'report' && <ReportDetailsDialog project={project} onClose={() => setDialog(undefined)} onApply={(p) => { change(p, 'Report details saved in the project'); setDialog(undefined); }} />}
      {typeof dialog === 'object' && <ImportDemandDialog project={project} pkg={dialog} onClose={() => setDialog(undefined)} onAccept={(p, m) => { change(p, m); setDialog(undefined); }} />}
    </div>
  );
}
