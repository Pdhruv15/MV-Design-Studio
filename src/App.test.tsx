// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import App from './App';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('app shell', () => {
  let root: Root;
  afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; });
  const click = (name: string) => act(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.trim() === name);
    if (!b) throw new Error(`no button ${name}`);
    b.click();
  });

  it('opens the sample, lists its demand and says files need the desktop app', () => {
    const host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    act(() => root.render(<App />));
    expect(host.textContent).toContain('MV Design Studio');
    click('Project');
    click('Sample');
    expect(host.textContent).toContain('Substations (16)');
    click('Transformer demand');
    expect(document.body.textContent).toContain('Demand from');
    click('Cancel');
    click('Export MV supply');
    expect(host.textContent).toContain('only in the desktop app');
    click('Documents');
    click('Report details');
    expect(document.body.textContent).toContain('Voltage drop limit');
    click('Cancel');
    click('Design report');
    expect(host.textContent).toContain('only in the desktop app');
  });
});
