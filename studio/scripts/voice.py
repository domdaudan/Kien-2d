"""Step 2: the voice. Speech with word timings, then the pauses tightened to the genre's pace.

npm run voice -- <slug> [--force]
Reads  projects/<project>/episodes/<slug>/episode.json  (script, voice, voices, engine, gaps)
Writes projects/<project>/episodes/<slug>/audio/voice.wav (tightened; with ElevenLabs also voice_raw.mp3), words.json (word timings
       after tightening, used by plan.py) and out/<slug>/words_raw.json. Prints the credits it used.

Two engines, chosen by episode.json "engine". Without it the engine is ElevenLabs; new episodes are made with "voicestudio".

  "elevenlabs" (default): text-to-speech with character timestamps. The API is only called when the text or the voice settings
    change (cached by a hash), so re-running to retune the gaps is free.
    "voice": {"id": "TX3LPaxmHKxFdv7VOQHJ", "model": "eleven_multilingual_v2",
              "settings": {"stability": 0.4, "similarity_boost": 0.8, "style": 0.35, "use_speaker_boost": true}}  (all optional)
    "voices" (optional, for dialogue): {"narrator": {"id": ...}, "lam": {"id": ..., "settings": {...}}}. A script entry with
    "speaker": "lam" is voiced by that voice; entries without one by "narrator" (or "voice"). Each run of lines by one speaker is
    one take, cached in out/<slug>/voice_parts/, joined with a short pause.

  "voicestudio": local and free with VoiceStudio (OmniVoice). Each speaker in "voices" is
    {"design": "female, young adult, moderate pitch", "seed": 11, "ref": "library/voices/<name>"}: the first run designs the
    voice once (ref.wav + ref.txt, shared by every episode that names the same ref), then every line is cloned from it, so a
    character sounds the same in every episode. Word timings come from faster-whisper. Needs VOICESTUDIO_DIR (the VoiceStudio
    checkout with its .venv-test) in the environment or a .env above the studio.

"gaps" (seconds, all optional): {"word": 0.12, "comma": 0.2, "sentence": 0.3, "question": 0.45,
  "pairs": {"anything|One": 0.6}}  -> every pause longer than its limit is cut to the limit, from its middle.
"""
import base64, hashlib, json, pathlib, re, subprocess, sys, tempfile, time

import numpy as np

from wi import SR, api, cli, decode, env_get, ep_dir, load_episode, load_json, log_cost, out_dir, pub_dir, ref_signature, ref_text, require_approved, save_json, spent_since, take_is_stale, write_wav, ROOT

args = cli(__doc__)
slug = args[0]
force = '--force' in args
require_approved(slug, 'script')
ep = load_episode(slug)
V = {'id': 'TX3LPaxmHKxFdv7VOQHJ', 'model': 'eleven_multilingual_v2', 'settings': {'stability': 0.4, 'similarity_boost': 0.8, 'style': 0.35, 'use_speaker_boost': True}}
V.update(ep.get('voice', {}))
VOICES = ep.get('voices') or {}
ENGINE = ep.get('engine', 'elevenlabs')
LOCAL = ENGINE == 'voicestudio'
MULTI = LOCAL or (bool(VOICES) and any('speaker' in b for b in ep['script']))
LANG = ep.get('language') or 'vi'
REF_TEXT = ref_text(LANG)
text = ' '.join(b['text'].strip() for b in ep['script'])
sig = hashlib.sha1(json.dumps([text, V], sort_keys=True).encode()).hexdigest()[:12]
raw_mp3 = pub_dir(slug) / 'voice_raw.mp3'
raw_words = out_dir(slug) / 'words_raw.json'
meta = load_json(out_dir(slug) / 'voice_meta.json', {})


def parse_alignment(al):
    """ElevenLabs' per-character alignment to words: {w, s, e, p} where p is the punctuation after the word (it decides how
    long its pause may be)."""
    words, cur = [], None
    for ch, s, e in zip(al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']):
        if re.match(r"[\w'’]", ch):
            if cur is None:
                cur = {'w': '', 's': s, 'e': e, 'p': ''}
            cur['w'] += ch
            cur['e'] = e
        else:
            if cur is not None:
                words.append(cur)
                cur = None
            if words and ch.strip():
                words[-1]['p'] += ch
    if cur:
        words.append(cur)
    for w in words:
        w['s'], w['e'] = round(w['s'], 3), round(w['e'], 3)
    return words


def elevenlabs(voice_id, model, settings, t):
    res = json.loads(api(f'/v1/text-to-speech/{voice_id}/with-timestamps?output_format=mp3_44100_128', {'text': t, 'model_id': model, 'voice_settings': settings}))
    return base64.b64decode(res['audio_base64']), parse_alignment(res['alignment'])


def voicestudio_run(jobs):
    """Run vs_tts.py inside VoiceStudio's environment for a list of jobs; returns its per-job results."""
    vs = env_get('VOICESTUDIO_DIR') or str(ROOT / 'VoiceStudio')
    if not (pathlib.Path(vs) / '.venv-test' / 'bin' / 'python').exists():
        raise SystemExit('VoiceStudio not found: run npm run setup (it installs VoiceStudio/), or set VOICESTUDIO_DIR in .env.')
    py = str(pathlib.Path(vs) / '.venv-test' / 'bin' / 'python')
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf-8') as f:
        json.dump({'whisper': ep.get('whisper', 'small'), 'jobs': jobs}, f, ensure_ascii=False)
        jp = f.name
    print(f'VoiceStudio: {len(jobs)} takes (local, no credits); loading the models...')
    proc = subprocess.run([py, str(pathlib.Path(__file__).with_name('vs_tts.py')), vs, jp], capture_output=True, text=True, cwd=vs)
    res = [json.loads(l) for l in proc.stdout.splitlines() if l.startswith('{')]
    for r in res:
        print(('  ok  ' if r.get('ok') else '  FAIL ') + str(r.get('out', '')).split('/')[-1] + ('  heard: ' + r.get('heard', '') if r.get('ok') else '  ' + r.get('error', '')))
    if proc.returncode != 0 or len(res) < len(jobs):
        print(proc.stderr[-3000:])
        raise SystemExit('VoiceStudio failed (see above).')
    if not all(r.get('ok') for r in res):
        raise SystemExit('Some VoiceStudio takes failed.')
    return res


def speaker_runs():
    """The script as takes: one per run of lines by the same speaker (the local engine: one take per line, so nothing gets skipped)."""
    runs = []
    for b in ep['script']:
        spk = b.get('speaker', 'narrator')
        if runs and runs[-1][0] == spk and not LOCAL:
            runs[-1][1].append(b['text'].strip())
        else:
            runs.append((spk, [b['text'].strip()]))
    return runs


def voice_cfg(spk):
    """The ElevenLabs/VoiceStudio settings of one speaker: the episode's voice with the speaker's own on top."""
    cfg = json.loads(json.dumps(V))
    sv = VOICES.get(spk, VOICES.get('narrator', {}))
    cfg.update({k: v for k, v in sv.items() if k not in ('settings', 'name')})
    if 'settings' in sv:
        cfg['settings'] = {**cfg['settings'], **sv['settings']}
    return sv, cfg


def ref_path(sv, spk):
    return ROOT / sv.get('ref', f'library/voices/{slug}-{spk}')


def take_inputs(sv, spk):
    """What a local take depends on besides its text and settings: the reference voice, whisper's size, the language."""
    return {'ref': ref_signature(ref_path(sv, spk)), 'whisper': ep.get('whisper', 'small'), 'language': LANG}


def make_multi():
    """Voice every take (cached by its own text and voice), join them with a short pause. Returns (samples, words)."""
    parts_dir = out_dir(slug) / 'voice_parts'
    parts_dir.mkdir(parents=True, exist_ok=True)
    gap = float(ep.get('speaker_gap', 0.35))
    xs, words, t_off = [], [], 0.0
    called, chars, t0 = 0, 0, time.time()
    todo, parts = [], []  # local takes still to make; (speaker, wav, json) of every take, in order
    for spk, lines in speaker_runs():
        sv, cfg = voice_cfg(spk)
        t = re.sub(r'\s*(\.\.\.|…)\s*', ', ', ' '.join(lines))  # an ellipsis confuses the speech model and whisper: a pause it can say; the script keeps its dots
        psig = hashlib.sha1(json.dumps([t, cfg], sort_keys=True).encode()).hexdigest()[:12]
        pm, pw = parts_dir / f'{psig}.{"wav" if LOCAL else "mp3"}', parts_dir / f'{psig}.json'
        stale = force or not pm.exists() or not pw.exists() or (LOCAL and take_is_stale(load_json(pw), take_inputs(sv, spk)))
        if LOCAL:
            if stale:
                todo.append({'spk': spk, 'text': t, 'out': str(pm.resolve()), 'seed': int(sv.get('seed', 42)), 'language': LANG})
            parts.append((spk, pm, pw))
            continue
        if stale:
            print(f'{len(t)} characters to ElevenLabs ({spk}, voice {cfg["id"]})')
            audio, ws = elevenlabs(cfg['id'], cfg['model'], cfg['settings'], t)
            pm.write_bytes(audio)
            save_json(pw, ws)
            called += 1
            chars += len(t)
        parts.append((spk, pm, pw))
    if LOCAL and todo:
        design, need = [], {j['spk'] for j in todo}
        for spk in need:
            sv = VOICES.get(spk, VOICES.get('narrator', {}))
            ref = ref_path(sv, spk)
            ref.parent.mkdir(parents=True, exist_ok=True)
            if not ref.with_suffix('.wav').exists():
                if not sv.get('design'):
                    raise SystemExit(f'voice "{spk}": no ref audio at {ref}.wav and no "design" to make one')
                design.append({'text': REF_TEXT, 'out': str(ref.with_suffix('.wav')), 'instruct': sv['design'], 'seed': int(sv.get('seed', 42)), 'language': LANG})
                ref.with_suffix('.txt').write_text(REF_TEXT, encoding='utf-8')
        jobs = list(design)
        for j in todo:
            sv = VOICES.get(j['spk'], VOICES.get('narrator', {}))
            ref = ref_path(sv, j['spk'])
            jobs.append({'text': j['text'], 'out': j['out'], 'seed': j['seed'], 'language': LANG, 'ref_audio': str(ref.with_suffix('.wav')),
                         'ref_text': ref.with_suffix('.txt').read_text(encoding='utf-8') if ref.with_suffix('.txt').exists() else REF_TEXT,
                         **({'speed': sv['speed']} if sv.get('speed') else {})})
        voicestudio_run(jobs)
        for j in todo:  # remember what each take was made with, so changing the reference voice remakes it
            sv = VOICES.get(j['spk'], VOICES.get('narrator', {}))
            pw = pathlib.Path(j['out']).with_suffix('.json')
            saved = load_json(pw)
            saved['inputs'] = take_inputs(sv, j['spk'])
            save_json(pw, saved)
    for spk, pm, pw in parts:
        xp = decode(pm)
        saved = load_json(pw)
        for w in (saved['words'] if LOCAL else saved):
            words.append({**w, 'spk': spk, 's': round(w['s'] + t_off, 3), 'e': round(w['e'] + t_off, 3)})
        if words:
            words[-1]['p'] = words[-1]['p'] or '.'
        xs.append(xp)
        xs.append(np.zeros(int(gap * SR)))
        t_off += len(xp) / SR + gap
    if LOCAL and todo:
        log_cost(slug, 'voice', 0, f'VoiceStudio (local) {sum(len(j["text"]) for j in todo)} characters in {len(todo)} takes')
    elif called:
        used, n = spent_since(t0, expect=called)
        log_cost(slug, 'voice', used, f'{chars} characters in {called} takes' + ('' if n >= called else '; not all in the history yet, check the usage page'))
    else:
        print('Voice unchanged since the last call: reusing it (no credits).')
    x = np.concatenate(xs)
    write_wav(pub_dir(slug) / 'voice_raw.wav', x)
    save_json(raw_words, words)
    return x


def make_single():
    """One take for the whole script (ElevenLabs), cached by a hash of the text and the voice settings."""
    if force or meta.get('sig') != sig or not raw_mp3.exists() or not raw_words.exists():
        print(f'{len(text)} characters to ElevenLabs (voice {V["id"]})')
        t0 = time.time()
        audio, words = elevenlabs(V['id'], V['model'], V['settings'], text)
        raw_mp3.write_bytes(audio)
        save_json(raw_words, words)
        save_json(out_dir(slug) / 'voice_meta.json', {'sig': sig, 'chars': len(text)})
        used, n = spent_since(t0, expect=1)
        log_cost(slug, 'voice', used, f'{len(text)} characters' + ('' if n else '; not in the history yet, check the usage page'))
    else:
        print('Voice unchanged since the last call: reusing it (no credits).')
    return decode(raw_mp3)


def bare(w):
    return re.sub(r'[^\w]', '', w)


def tighten(words, x):
    """Cut every pause down to its limit. Returns (the new samples, the words moved to match, the cuts made)."""
    G = {'word': 0.12, 'comma': 0.2, 'sentence': 0.3, 'question': 0.45, 'pairs': {}}
    G.update(ep.get('gaps', {}))
    # Some models and languages (eleven_v3, Vietnamese) fold the pause before a sentence into its first word's timing, so
    # the pause can't be tightened. Snap each word's start forward to where its sound actually begins.
    win = int(0.01 * SR)
    thr = 0.06 * max(1e-9, np.abs(x).max())
    for w in words:
        a, b = int(w['s'] * SR), int(w['e'] * SR)
        seg = np.abs(x[a:b])
        if len(seg) < 3 * win:
            continue
        env = np.convolve(seg, np.ones(win) / win, mode='same')
        on = np.flatnonzero(env > thr)
        head = (on[0] / SR) if len(on) else (w['e'] - w['s'] - 0.12)
        if head > 0.06:
            w['s'] = round(w['s'] + max(0.0, head - 0.03), 3)  # keep 30 ms before the onset
    cuts = []
    for a, b in zip(words, words[1:]):
        gap = b['s'] - a['e']
        key = bare(a['w']) + '|' + bare(b['w'])
        if key in G['pairs']:
            keep = G['pairs'][key]
        elif '?' in a['p'] or '!' in a['p']:
            keep = G['question']
        elif '.' in a['p'] or ':' in a['p'] or ';' in a['p'] or '…' in a['p']:
            keep = G['sentence']
        elif ',' in a['p'] or '—' in a['p'] or '-' in a['p']:
            keep = G['comma']
        else:
            keep = G['word']
        if gap > keep:
            mid = (a['e'] + b['s']) / 2
            rm = gap - keep
            cuts.append((mid - rm / 2, mid + rm / 2))
    parts, last = [], 0.0
    for s, e in cuts:
        parts.append(x[int(last * SR):int(s * SR)])
        last = e
    parts.append(x[int(last * SR):])
    fade = int(0.004 * SR)  # a 4 ms fade either side of each join, so no click
    for i, part in enumerate(parts):
        part = part.copy()
        if i > 0 and len(part) > fade:
            part[:fade] *= np.linspace(0, 1, fade)
        if i < len(parts) - 1 and len(part) > fade:
            part[-fade:] *= np.linspace(1, 0, fade)
        parts[i] = part
    y = np.concatenate(parts)

    def shift(t):
        return t - sum(min(e, t) - s for s, e in cuts if t > s)

    out = [{'w': w['w'], 's': round(shift(w['s']), 3), 'e': round(shift(w['e']), 3), 'p': w.get('p', ''), **({'spk': w['spk']} if 'spk' in w else {})} for w in words]
    return y, out, cuts


def retempo(y, out, k):
    """Speed the whole voice up by k (ffmpeg atempo: pitch kept) and move every word to match. Keeps the takes as they are."""
    with tempfile.TemporaryDirectory() as td:
        a, b = pathlib.Path(td) / 'a.wav', pathlib.Path(td) / 'b.wav'
        write_wav(a, y)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(a), '-filter:a', f'atempo={k}', '-ar', str(SR), str(b)], check=True)
        z = decode(b)
    return z, [{**w, 's': round(w['s'] / k, 3), 'e': round(w['e'] / k, 3)} for w in out]


x = make_multi() if MULTI else make_single()
y, out, cuts = tighten(load_json(raw_words), x)
TEMPO = float(ep.get('tempo', 1))  # "tempo": 1.12 -> 12% faster, after the pauses are tightened
if abs(TEMPO - 1) > 1e-3:
    n0 = len(y)
    y, out = retempo(y, out, TEMPO)
    print(f'Tempo x{TEMPO}: {n0 / SR:.2f} s -> {len(y) / SR:.2f} s')
write_wav(pub_dir(slug) / 'voice.wav', y)
save_json(ep_dir(slug) / 'words.json', out)
print(f'Tightened {len(cuts)} pauses, removed {sum(e - s for s, e in cuts):.2f} s: {len(x) / SR:.2f} s -> {len(y) / SR:.2f} s')
print(' '.join(f"{w['w']}@{w['s']}" for w in out))
