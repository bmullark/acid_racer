import { $ } from '../util/dom.js';
import { toast } from '../ui/toast.js';

/** Top-bar song controls: load a file, built-in demo, preview, BPM fix-ups, drag-and-drop. */
export function bindSongControls(app) {
  const { audio, project, editor } = app;

  async function loadSongFile(file) {
    if (!file) return;
    project.cues = []; project.events = null; project.songId = null;
    toast(`ANALYSING ${file.name.toUpperCase()}…`, 8000);
    try {
      await audio.loadArrayBuffer(await file.arrayBuffer(), file.name.replace(/\.[^.]+$/, ''));
      project.bpmOverride = null;
      project.songName = file.name;
      audio.song.bpm = audio.song.detectedBpm;
      project.emit();
      toast(`LOADED · ${audio.song.detectedBpm} BPM · ${audio.song.drops.length} DROPS FOUND`);
    } catch (e) {
      console.error(e);
      toast('COULD NOT DECODE THAT FILE');
    }
  }

  function setBpm(value) {
    const bpm = Math.max(60, Math.min(200, value));
    project.bpmOverride = bpm;
    if (audio.song) audio.song.bpm = bpm;
    project.emit();
  }

  $('btn-song').onclick = () => $('file-song').click();
  $('file-song').onchange = (e) => loadSongFile(e.target.files[0]);
  $('btn-demo').onclick = async () => {
    toast('RENDERING DEMO…', 8000);
    project.cues = []; project.events = null; project.songId = null;
    await audio.loadDemo();
    project.bpmOverride = null;
    project.emit();
    toast('DEMO LOADED · 128 BPM');
  };
  $('btn-preview').onclick = () => { audio.ensure(); editor.togglePreview(); };
  $('bpm').onchange = (e) => setBpm(parseFloat(e.target.value) || 120);
  $('btn-half').onclick = () => setBpm(audio.bpm / 2);
  $('btn-double').onclick = () => setBpm(audio.bpm * 2);

  // drop a song (or a track .json) anywhere on the page
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('audio')) loadSongFile(file);
    else if (file && file.name.endsWith('.json')) file.text().then((t) => importTrack(app, t));
  });
}

/** Parse a track file and load it into the project. */
export function importTrack(app, text) {
  const { project } = app;
  try {
    project.fromJSON(JSON.parse(text));
    toast('TRACK LOADED' + (project.songName ? ` · RELOAD SONG: ${project.songName}` : ''));
  } catch (e) {
    toast('NOT A VALID TRACK FILE');
  }
}
