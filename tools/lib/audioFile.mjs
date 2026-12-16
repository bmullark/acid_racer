import { spawnSync } from 'node:child_process';

/** Duration of an audio file in seconds via afinfo (macOS) or ffprobe; 0 if neither can tell us. */
export function audioSeconds(file) {
  const tools = [
    ['afinfo', [file], /estimated duration: ([\d.]+)/],
    ['ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], /([\d.]+)/],
  ];
  for (const [cmd, args, pattern] of tools) {
    try {
      const out = spawnSync(cmd, args, { encoding: 'utf8' }).stdout || '';
      const m = pattern.exec(out);
      if (m) return Number(m[1]);
    } catch (e) { /* try the next tool */ }
  }
  return 0;
}
