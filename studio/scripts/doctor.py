"""Check the machine and the project structure (from studio/): npm run doctor. Exit code 1 if something must be fixed.
Never prints key values, only whether the name is set.
"""
import json, os, pathlib, re, shutil, subprocess, sys, urllib.request

from envfile import env_get

S = pathlib.Path.cwd()
if not (S / 'src' / 'engine').exists():
    raise SystemExit('Run this from studio/ (npm run doctor).')
R = S.parent
bad, warn = [], []
def ok(msg): print(f'  ok    {msg}')
def fail(msg): print(f'  FAIL  {msg}'); bad.append(msg)
def note(msg): print(f'  note  {msg}'); warn.append(msg)

print('Machine')
for tool in ('node', 'npx', 'ffmpeg', 'ffprobe'):
    ok(tool) if shutil.which(tool) else fail(f'{tool} is missing')
ok('studio packages') if (S / 'node_modules' / 'remotion').exists() else fail('node_modules: run ./cai-dat.sh')
E3 = R / 'engine-3d'
if E3.exists():
    ok('engine-3d packages (3d-cards)') if (E3 / 'node_modules' / 'remotion').exists() else fail('engine-3d/node_modules: run ./cai-dat.sh')
    chrome = os.environ.get('CHROME_PATH') or next((c for c in ('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable') if pathlib.Path(c).exists()), None)
    ok('Google Chrome (3D drawing for 3d-cards)') if chrome else note('Google Chrome not found: 3d-cards renders need it for WebGL (or set CHROME_PATH)')
py = R / '.venv' / 'bin' / 'python'
if py.exists() and subprocess.run([str(py), '-c', 'import numpy, PIL, cv2'], capture_output=True).returncode == 0:
    ok('Python packages (.venv)')
else:
    fail('.venv with numpy, Pillow, opencv: run ./cai-dat.sh')
vs = env_get('VOICESTUDIO_DIR', R)
vs = vs or (str(R / 'VoiceStudio') if (R / 'VoiceStudio').exists() else None)
ok('VoiceStudio (local voices)') if vs and (pathlib.Path(vs) / '.venv-test' / 'bin' / 'python').exists() else fail('VoiceStudio is not installed: run ./cai-dat.sh (or set VOICESTUDIO_DIR in .env)')
ok('ELEVENLABS_API_KEY is set') if env_get('ELEVENLABS_API_KEY', R) else note('ELEVENLABS_API_KEY is not set: only clips already in library/sfx can be used')
C = R / 'tools' / 'ComfyUI'
if not (C / '.venv' / 'bin' / 'python').exists():
    note('ComfyUI is not installed: only the puppet form needs it, to draw (./cai-dat.sh without --khong-ve installs it)')
else:
    ok('ComfyUI installed')
    for m in ('checkpoints/animagine-xl-4.0-opt.safetensors', 'controlnet/controlnet-union-sdxl-promax.safetensors'):
        ok(pathlib.Path(m).name) if (C / 'models' / m).exists() else fail(f'model {m}: run ./cai-dat.sh')
    try:
        urllib.request.urlopen('http://127.0.0.1:8188/system_stats', timeout=2); ok('ComfyUI is running')
    except Exception:
        note('ComfyUI is not running: npm run comfy before drawing')

print('Structure')
for old in ('what-if-studio', 'reference', 'studio/public', 'studio/library', 'studio/src/episodes', 'studio/src/projects'):
    if (R / old).exists():
        fail(f'{old} should not exist any more')
schema = S / 'schema'
FORMS = json.loads((schema / 'forms.json').read_text(encoding='utf-8'))['forms']
STYLES = json.loads((schema / 'styles.json').read_text(encoding='utf-8'))['styles']
projects = [p for p in sorted((R / 'projects').iterdir()) if p.is_dir()]
guards, ids, n_eps, unlocked = set(), {}, 0, []
for p in projects:
    pj = p / 'project.json'
    if not pj.exists():
        fail(f'{p.name}: no project.json'); continue
    d = json.loads(pj.read_text(encoding='utf-8'))
    if d.get('name') != p.name:
        fail(f'{p.name}: project.json says name "{d.get("name")}"')
    if d.get('art_style') is not None and d['art_style'] not in STYLES:
        fail(f'{p.name}: unknown art_style "{d["art_style"]}"')
    guards.update(d.get('guard_words', [])); guards.add(p.name)
    for e in sorted((p / 'episodes').glob('*/episode.json')):
        n_eps += 1
        slug = e.parent.name
        j = json.loads(e.read_text(encoding='utf-8'))
        if j.get('slug') != slug: fail(f'{slug}: episode.json says slug "{j.get("slug")}"')
        if j.get('project') != p.name: fail(f'{slug}: episode.json says project "{j.get("project")}"')
        if j.get('form') not in FORMS: fail(f'{slug}: unknown form "{j.get("form")}"')
        if j.get('render') not in ('vector', 'puppet', '3d-cards'): fail(f'{slug}: "render" must be vector, puppet or 3d-cards')
        if j.get('render') == '3d-cards' and not (p / 'cast.ts').exists(): fail(f'{p.name}: 3d-cards episodes need cast.ts (npm run new makes one)')
        if j.get('id') in ids: fail(f'{slug}: id "{j.get("id")}" is also used by {ids[j["id"]]}')
        ids[j.get('id')] = slug
        for k, v in (j.get('approvals') or {}).items():
            if k not in ('script', 'storyboard') or not isinstance(v, bool):
                fail(f'{slug}: approvals.{k} must be script or storyboard, true or false')
            elif v and k not in (j.get('approved_hash') or {}):
                unlocked.append(f'{slug} {k}')
        tl = e.parent / 'timeline.json'
        if tl.exists():
            for k, v in json.loads(tl.read_text(encoding='utf-8')).get('audio', {}).items():
                if isinstance(v, str) and not (R / 'projects' / v).exists():
                    fail(f'{slug}: timeline audio "{v}" is missing')
    for parts in sorted((p / 'cast').glob('*/base.png')):
        if not (parts.parent / 'parts.json').exists():
            fail(f'{p.name}: cast/{parts.parent.name} has base.png but no parts.json: run npm run prep')
        elif not (parts.parent / 'head.png').exists():
            fail(f'{p.name}: cast/{parts.parent.name} has no head.png: run ../.venv/bin/python scripts/head_cut.py <cast_dir>')
slugs = [e.parent.name for e in (R / 'projects').glob('*/episodes/*/episode.json')]
for s in {x for x in slugs if slugs.count(x) > 1}:
    fail(f'episode slug "{s}" is used more than once')
ok(f'{len(projects)} projects, {n_eps} episodes')
if unlocked:
    note(f'{len(unlocked)} approvals are not fingerprinted ({", ".join(unlocked)}): after showing the user again, npm run approve -- <slug> <what> locks them')
leaks = []
engine_files = list((S / 'src').rglob('*.ts')) + list((S / 'src').rglob('*.tsx'))
script_files = [x for x in (S / 'scripts').iterdir() if x.suffix in ('.py', '.mjs', '.sh') and x.name != 'doctor.py']
for f in engine_files + script_files:
    text = f.read_text(encoding='utf-8')
    for w in guards:
        # in scripts a project name only counts inside a string or a path ('lab', projects/lab/), not as a variable like `lab`
        pat = rf'(?<![\w-]){re.escape(w)}(?![\w-])' if f in engine_files else rf'["\'/]{re.escape(w)}["\'/]'
        if re.search(pat, text, re.I if w.islower() else 0):
            leaks.append(f'{f.relative_to(S)}: "{w}"')
ok('the engine names no project') if not leaks else [fail(f'engine names a project: {x}') for x in leaks]
missing = [n for n, s in STYLES.items() if not s.get('prompt') or not s.get('scene')]
ok(f'{len(STYLES)} art styles') if not missing else fail(f'styles without a prompt or scene look: {missing}')

print(f'\n{"Everything is fine." if not bad else str(len(bad)) + " to fix."}{" " + str(len(warn)) + " note(s)." if warn else ""}')
sys.exit(1 if bad else 0)
