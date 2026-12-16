import { $ } from '../util/dom.js';
import { STARTER } from '../starterTrack.js';
import { importTrack } from './songControls.js';
import { encodeRace } from '../share/trackCodec.js';
import { toast } from '../ui/toast.js';

const RESOLUTIONS = [240, 360, 480];

/** Top-bar project controls: name, export / import JSON, reset, render resolution, race. */
export function bindProjectControls(app) {
  const { project, editor, world } = app;

  $('proj-name').oninput = (e) => { project.name = e.target.value.toUpperCase(); project.persist(); };

  $('btn-export').onclick = () => {
    const blob = new Blob([JSON.stringify(project.toJSON(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(project.name || 'track').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.acidtrack.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('btn-share').onclick = async () => {
    const url = `${location.origin}${location.pathname}#race=${encodeRace(project.toJSON())}`;
    try { await navigator.clipboard.writeText(url); toast('Share link copied'); }
    catch (e) { prompt('Copy this link:', url); }
  };
  $('btn-import').onclick = () => $('file-import').click();
  $('file-import').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    importTrack(app, await file.text());
    e.target.value = '';
  };
  $('btn-reset').onclick = () => {
    if (!confirm('Replace the current track with the starter layout?')) return;
    project.replaceAll(STARTER.map((p) => ({ ...p })));
    editor.select(project.pieces.length - 1);
  };

  let resolution = 0;
  $('btn-rez').onclick = () => {
    resolution = (resolution + 1) % RESOLUTIONS.length;
    world.setRez(RESOLUTIONS[resolution]);
    $('btn-rez').textContent = `${RESOLUTIONS[resolution]}p`;
  };

  $('btn-race').onclick = () => app.setMode('race');
  $('btn-retry').onclick = () => app.race.start();
  $('btn-back').onclick = () => app.setMode('build');
  window.addEventListener('keydown', (e) => {
    if (app.mode === 'build' && e.key === 'Enter' && e.target.tagName !== 'INPUT') app.setMode('race');
  });
}
