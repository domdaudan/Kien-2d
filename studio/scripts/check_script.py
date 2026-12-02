"""Check an episode's script before voicing it (from studio/): npm run check -- <slug>

Reports the form, the estimated length against target_seconds, lines too long to say in one breath, and lines with a number
when `science` is empty. Exit code 1 only for errors; warnings need a person's judgment.
"""
import json, pathlib, re, sys

FORMS = set(json.loads((pathlib.Path(__file__).parent.parent / 'schema' / 'forms.json').read_text(encoding='utf-8'))['forms'])
# spoken words a second, measured on finished episodes of the studio; each Vietnamese syllable counts as a word
RATE = {'vi': 3.8, 'en': 2.7}
LONG_LINE = {'vi': 26, 'en': 20}

if len(sys.argv) != 2:
    raise SystemExit(__doc__)
slug = sys.argv[1]
found = list(pathlib.Path('../projects').glob(f'*/episodes/{slug}/episode.json'))
if len(found) != 1:
    raise SystemExit(f'Episode "{slug}": found {len(found)} under projects/*/episodes/: run this from the studio folder')
path = found[0]
ep = json.loads(path.read_text(encoding='utf-8'))
errors, warnings = [], []

form = ep.get('form')
if not form:
    warnings.append('no "form": choose one from studio/docs/script.md')
elif form not in FORMS:
    errors.append(f'unknown form "{form}": use one of {", ".join(sorted(FORMS))}')
if form == 'custom' and not ep.get('structure'):
    errors.append('form "custom" needs the beats written in "structure"')
if ep.get('power') and form not in (None, 'what-if', 'story', 'custom'):
    warnings.append(f'"power" in a "{form}" episode: keep it only if the idea really asks for it')

script = ep.get('script') or []
if not script:
    errors.append('the script is empty')
lang = ep.get('language', 'en')
limit = LONG_LINE.get(lang, 20)
words = 0
for i, line in enumerate(script, 1):
    text = line.get('text', '')
    n = len(text.split())
    words += n
    for sentence in re.split(r'(?<=[.!?…])\s+', text):
        if len(sentence.split()) > limit:
            warnings.append(f'line {i}: a sentence of {len(sentence.split())} words is long to say in one breath')
    if re.search(r'\d', text) and not ep.get('science'):
        warnings.append(f'line {i} has a number and "science" is empty: source it if it is a real-world claim')

rate = RATE.get(lang, 2.7)
est = words / rate
target = ep.get('target_seconds')
print(f'{slug}: form {form or "(none)"}, {len(script)} lines, {words} words, about {est:.0f} s of speech' + (f', target {target} s' if target else ''))
if target and not 0.75 * target <= est <= 1.15 * target:
    warnings.append(f'about {est:.0f} s of speech against a target of {target} s')
if not target:
    warnings.append('no "target_seconds"')
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import staging
stage_errors, stage_warnings = staging.problems(ep)
errors += stage_errors
warnings += stage_warnings
for w in warnings:
    print('  warning:', w)
for e in errors:
    print('  ERROR:', e)
sys.exit(1 if errors else 0)
