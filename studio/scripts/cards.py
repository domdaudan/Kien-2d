"""For "render": "3d-cards" episodes (two people in the 3D park of ../engine-3d), after npm run plan and npm run sfx:

    npm run cards -- <slug>

Writes, in the episode folder:
  lines.json      when each script line is spoken, [{"i", "spk", "s", "e"}]: words.json matched to the script, line by line
  audio/mix.wav   voice, effects and music at the volumes in timeline.json, brought to -14 LUFS (engine-3d plays it)
Then, in ../engine-3d: npm run stills -- <slug> (storyboard), npm run render -- <slug> (the video).
"""
import difflib, json, subprocess, tempfile, pathlib, unicodedata

import numpy as np

from wi import SR, cli, decode, ep_dir, load_episode, load_json, norm, save_json, stem, write_wav

slug = cli(__doc__)[0]
ep = load_episode(slug)
if ep.get('render') != '3d-cards':
    raise SystemExit(f'{slug}: "render" is "{ep.get("render")}", not "3d-cards"')
folder = ep_dir(slug)
words = load_json(folder / 'words.json', [])
tl = load_json(folder / 'timeline.json', {})
if not words:
    raise SystemExit('No words.json yet: run npm run voice first.')
if not tl.get('segments'):
    raise SystemExit('No cuts in timeline.json yet: run npm run plan first.')

# ---------------------------------------------------------------- lines: which spoken words belong to which script line
script_tokens, owner = [], []
for i, line in enumerate(ep['script']):
    for t in line['text'].split():
        n = norm(unicodedata.normalize('NFC', t))
        if n:
            script_tokens.append(n)
            owner.append(i)
spoken = [norm(unicodedata.normalize('NFC', w['w'])) for w in words]
match = {}
for blk in difflib.SequenceMatcher(None, script_tokens, spoken, autojunk=False).get_matching_blocks():
    for k in range(blk.size):
        match[blk.a + k] = blk.b + k
lines = []
for i, line in enumerate(ep['script']):
    idx = [match[k] for k, o in enumerate(owner) if o == i and k in match]
    if not idx:
        raise SystemExit(f'line {i} ("{line["text"][:40]}") was not found in words.json: re-run npm run voice and read what whisper heard')
    a, b = min(idx), max(idx)
    lines.append({'i': i, 'spk': line.get('speaker') or words[a].get('spk', 'narrator'), 's': words[a]['s'], 'e': words[b]['e']})
for p, q in zip(lines, lines[1:]):
    if q['s'] < p['s']:
        raise SystemExit(f'lines {p["i"]} and {q["i"]} come out of order: check words.json against the script')
save_json(folder / 'lines.json', lines)
print(f'lines.json: {len(lines)} lines, {lines[0]["s"]:.2f} s to {lines[-1]["e"]:.2f} s')

# ---------------------------------------------------------------- the mix
A = tl.get('audio', {})
n = int(round(tl['total'] / tl.get('fps', 30) * SR))
mix = np.zeros(n)
used = []
for k in ('voice', 'sfx', 'music'):
    p = stem(slug, k)
    if not p:
        continue
    x = decode(p) * float(A.get(f'{k}Vol', 1))
    m = min(n, len(x))
    mix[:m] += x[:m]
    used.append(k)
if 'voice' not in used:
    raise SystemExit('No audio/voice.wav: run npm run voice first.')
out = folder / 'audio' / 'mix.wav'
with tempfile.TemporaryDirectory() as td:
    raw = pathlib.Path(td) / 'raw.wav'
    write_wav(raw, mix, peak=0.9 if np.abs(mix).max() > 0.9 else None)  # loudnorm sets the level; only keep the sum from clipping
    I, TP, LRA = -14.0, -1.5, 11
    first = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(raw), '-af', f'loudnorm=I={I}:TP={TP}:LRA={LRA}:print_format=json', '-f', 'null', '-'],
                           capture_output=True, text=True, encoding='utf-8', errors='ignore').stderr
    m = json.loads(first[first.rfind('{'):first.rfind('}') + 1])
    filt = (f"loudnorm=I={I}:TP={TP}:LRA={LRA}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
            f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(raw), '-af', filt, '-ar', '48000', str(out)], check=True)
print(f'audio/mix.wav: {" + ".join(used)}, {n / SR:.1f} s at -14 LUFS')
print(f'Next, in ../engine-3d: npm run stills -- {slug}   then   npm run render -- {slug}')
