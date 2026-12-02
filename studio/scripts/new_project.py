"""Start a project on any topic, or add an episode to one (from studio/):

    npm run new -- <project> <slug> --form drama --style doll --render puppet [--seconds 60] [--lang vi] [--title "A|B"]

--render: how the episode is drawn (ask the user, per project):
  puppet    AI-drawn characters moved by code, settings drawn by AI (docs/dang-doi-thuong.md); npm run direct makes the shots
  3d-cards  code-drawn chibi characters on cards in a 3D park, vertical 1080x1920, drawn by ../engine-3d (docs/dang-chibi-3d.md)
  vector    code-drawn stick figures and diagrams (docs/vector/)

--form and --style come from schema/forms.json and schema/styles.json. Ask the user which style first: there is no default.
A new project needs --style; an existing project already has one (--style may be left out, and may not contradict it).
Creates, and never overwrites:
  projects/<project>/project.json, bible.md, looks.ts, reference/, cast/, scenes/, props/
  projects/<project>/episodes/<slug>/episode.json, shots.tsx, index.tsx, words.json, timeline.json
The studio finds new episodes by itself. Next: write the script (docs/script.md), npm run check -- <slug>.
"""
import argparse, json, pathlib, re

SCHEMA = pathlib.Path(__file__).parent.parent / 'schema'
FORMS = json.loads((SCHEMA / 'forms.json').read_text(encoding='utf-8'))['forms']
STYLES = list(json.loads((SCHEMA / 'styles.json').read_text(encoding='utf-8'))['styles'])
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('project'); ap.add_argument('slug')
ap.add_argument('--form', required=True, choices=FORMS)
ap.add_argument('--style', choices=STYLES)
ap.add_argument('--seconds', type=int, default=60)
ap.add_argument('--lang', default='vi')
ap.add_argument('--title', default='TIÊU ĐỀ|DÒNG HAI')
ap.add_argument('--render', choices=['puppet', '3d-cards', 'vector'], default='vector')
a = ap.parse_args()
for name in (a.project, a.slug):
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]*', name):
        raise SystemExit(f'"{name}": use lowercase letters, digits and dashes')
STUDIO = pathlib.Path.cwd()
if not (STUDIO / 'src' / 'engine').exists():
    raise SystemExit('Run this from studio/ (npm run new -- ...).')
ROOT = STUDIO.parent
proj = ROOT / 'projects' / a.project
ep = proj / 'episodes' / a.slug
taken = [p for p in (ROOT / 'projects').glob(f'*/episodes/{a.slug}') if p != ep]
if taken:
    raise SystemExit(f'Episode "{a.slug}" already exists in {taken[0].parent.parent.name}: slugs are unique across projects.')
pj = proj / 'project.json'
if pj.exists():
    style = json.loads(pj.read_text(encoding='utf-8')).get('art_style')
    if a.style and style and a.style != style:
        raise SystemExit(f'Project "{a.project}" uses style "{style}", not "{a.style}". Change project.json on purpose if the user wants that.')
elif not a.style:
    raise SystemExit(f'New project "{a.project}": ask the user for --style ({", ".join(STYLES)}).')


def write(p, text):
    p.parent.mkdir(parents=True, exist_ok=True)
    if p.exists():
        print(f'  keep {p.relative_to(ROOT)}')
    else:
        p.write_text(text, encoding='utf-8')
        print(f'  new  {p.relative_to(ROOT)}')


title = a.title.split('|')
camel = ''.join(w.capitalize() for w in a.slug.split('-'))
var = camel[0].lower() + camel[1:]
if var[0].isdigit():
    var = 'ep' + camel
write(pj, json.dumps({'name': a.project, 'title': a.project, 'language': a.lang, 'audience': '', 'art_style': a.style, 'guard_words': [],
                      'approvals': {'style': bool(a.style), 'cast': False, 'scenes': False}}, indent=2, ensure_ascii=False) + '\n')
write(proj / 'bible.md', f'# {a.project}\n\nThe world, the tone, who it is for.\n\n## Characters\n\n## Season outline\n')
write(proj / 'looks.ts', "// Costumes for characters drawn with the vector rig: data, never in the engine.\nimport { DEFAULT_LOOK, Look } from '@engine';\n\nexport const LOOKS = {\n  lead: { ...DEFAULT_LOOK, jacket: '#3E6FB0', jacketShade: '#2F5688' },\n} satisfies Record<string, Look>;\nexport type CastName = keyof typeof LOOKS;\n")
for d in ('reference', 'cast', 'scenes', 'props'):
    (proj / d).mkdir(parents=True, exist_ok=True)
BASE = {
    'id': camel, 'slug': a.slug, 'project': a.project, 'form': a.form, 'render': a.render, 'target_seconds': a.seconds, 'audience': '', 'language': a.lang,
    'approvals': {'script': False, 'storyboard': False},
    'topic': '', 'title': title, 'engine': 'voicestudio', 'whisper': 'medium', 'speaker_gap': 0.4,
    'gaps': {'word': 0.12, 'comma': 0.25, 'sentence': 0.45, 'question': 0.8, 'pairs': {}},
}
SOUND = {'clips': {}, 'events': [], 'levels': {'sfx_lu': -13.0, 'music_lu': -14.0}}
TWO = {'a': {'design': 'male, young adult, low pitch', 'seed': 21, 'ref': f'library/voices/{a.project}-a'},
       'b': {'design': 'female, young adult, moderate pitch', 'seed': 34, 'ref': f'library/voices/{a.project}-b'}}
TWO_LINES = [{'beat': 'setup', 'speaker': 'a', 'text': 'Câu mở đầu của người A.'}, {'beat': 'reply', 'speaker': 'b', 'text': 'Câu đáp của người B.'}]

if a.render == 'puppet':
    write(ep / 'episode.json', json.dumps({**BASE,
        'voices': TWO, 'script': TWO_LINES, 'science': [], 'cast': ['a', 'b'], 'sets': [],
        'blocking': {'scene1': {'layout': 'facing', 'left': 'a', 'right': 'b', 'walls': {'a': 'opposite', 'b': 'wide'}, 'place': f'{a.project}/scenes/<place>'}},
        'direction': [{'emotion': 'neutral'}, {'emotion': 'smile'}], 'captions': True,
        'shots': [], 'edit': [], 'fx': [], 'tail': 1.0, 'sound': SOUND,
    }, ensure_ascii=False, indent=1) + '\n')
    write(ep / 'words.json', '[]\n')
    write(ep / 'timeline.json', json.dumps({'slug': a.slug, 'title': ' '.join(title), 'fps': 30, 'total': 90, 'segments': [], 'shots': [], 'fx': [], 'audio': {}}, ensure_ascii=False, indent=1) + '\n')
    write(ep / 'shots.tsx', '// Made by npm run direct: change "blocking" and "direction" in episode.json, not this file.\nexport {};\n')
    write(ep / 'index.tsx', f"""import React from 'react';
import {{ defineEpisode, Timeline }} from '@engine';
import timeline from './timeline.json';
import * as shots from './shots';

export const {var} = defineEpisode('{camel}', {{
  puppet: true,
  grain: false,
  vignette: false,
  timeline: timeline as Timeline,
  shots: shots as unknown as Record<string, React.FC<{{ t: number; len: number; f: number }}>>,
}});
""")
    nxt = f'write the script, "blocking" and "direction" in {ep.relative_to(ROOT)}/episode.json (docs/dang-doi-thuong.md)'
elif a.render == '3d-cards':
    SHOTS3D = [('HIGH', 'wide', 'máy trên cao nhìn xuống lối đi'), ('WIDE', 'wide', 'toàn cảnh rộng: hai người nhỏ giữa công viên'),
               ('TWO', 'wide', 'hai người, thấy cả chân'), ('MK', 'medium', 'trung cảnh người bên trái'), ('ML', 'medium', 'trung cảnh người bên phải'),
               ('OK', 'medium', 'qua vai người bên phải, nhìn người bên trái'), ('OL', 'medium', 'qua vai người bên trái, nhìn người bên phải'),
               ('CK', 'close', 'cận mặt người bên trái'), ('CL', 'close', 'cận mặt người bên phải'),
               ('XK', 'close', 'siêu cận mắt người bên trái'), ('XL', 'close', 'siêu cận mắt người bên phải')]
    write(ep / 'episode.json', json.dumps({**BASE, 'size': [1080, 1920],
        'voices': TWO, 'script': TWO_LINES, 'science': [], 'cast': ['a', 'b'], 'sets': [],
        'sides': {'left': 'a', 'right': 'b'},
        'acting': [{'left': {'face': 'angry', 'R': 'point'}, 'right': {'face': 'stunned'}},
                   {'left': {'face': 'doubt', 'R': 'hip', 'L': 'hip'}, 'right': {'face': 'determined', 'L': 'open'}, 'beats': [{'at': 'người', 'right': {'face': 'smile'}}]}],
        'light': [{'line': 0, 'light': 'dusk'}],
        'shots': [{'id': i, 'size': z, 'set': 'park', 'key': 30, 'note': n} for i, z, n in SHOTS3D],
        'edit': [{'shot': 'TWO', 'at': 's:0'}, {'shot': 'CL', 'at': 'Câu#2'}],
        'fx': [], 'tail': 2.0, 'sound': SOUND,
    }, ensure_ascii=False, indent=1) + '\n')
    write(ep / 'words.json', '[]\n')
    write(ep / 'timeline.json', json.dumps({'slug': a.slug, 'title': ' '.join(title), 'fps': 30, 'total': 90, 'segments': [], 'shots': [], 'fx': [], 'audio': {}}, ensure_ascii=False, indent=1) + '\n')
    write(proj / 'cast.ts', """// Vẻ ngoài của các nhân vật chibi trong dự án, theo mã người nói trong "script" (rig: studio/src/engine/chibi.tsx).
// Xem trước: npm run preview trong engine-3d, hoặc mở bất kỳ tập nào của dự án. Đổi màu, kiểu tóc, áo ở đây.
import type { ChibiLook } from '../../studio/src/engine/chibi';

const BASE = { line: '#2A2226', skinShade: '#E8B892' };
export const CAST: Record<string, ChibiLook> = {
  // người A: nam ~28 tuổi, tóc quiff nâu, sơ mi trắng
  a: { ...BASE, skin: '#EFC4A0', blush: 0.12, male: true, hair: '#6E513D', hairSheen: '#B8977A', hairStyle: 'quiff', top: 'shirt', topColor: '#F5F2EA', topShade: '#DCD6C9', bottom: 'pants', bottomColor: '#3D3F49', feet: 'sneaker', shoe: '#3A3236', build: 'adult' },
  // người B: nữ ~21 tuổi, tóc dài uốn, áo đen, chân váy be
  b: { ...BASE, skin: '#F7D4B4', blush: 0.45, hair: '#3E2A22', hairHi: '#C99A5C', hairSheen: '#8A6650', hairStyle: 'ccurl', top: 'offshoulder', topColor: '#26252B', topShade: '#1B1A1F', bottom: 'skirt', bottomColor: '#D9C3A5', feet: 'sneaker', build: 'adult' },
};
""")
    nxt = f'write the script, "sides", "acting" and "edit" in {ep.relative_to(ROOT)}/episode.json, and the looks in {proj.relative_to(ROOT)}/cast.ts (docs/dang-chibi-3d.md)'
else:
    write(ep / 'episode.json', json.dumps({**BASE,
        'voices': {'narrator': {'design': 'female, young adult, moderate pitch', 'seed': 11, 'ref': f'library/voices/{a.project}-narrator'}},
        'script': [{'beat': 'opening', 'text': 'Câu mở đầu.'}], 'science': [], 'cast': ['lead'], 'sets': [],
        'shots': [{'id': 'S1', 'size': 'medium', 'set': '', 'key': 30, 'note': ''}], 'edit': [{'shot': 'S1', 'at': 'Câu'}],
        'fx': [], 'tail': 1.0, 'sound': SOUND,
    }, ensure_ascii=False, indent=1) + '\n')
    write(ep / 'words.json', '[]\n')
    write(ep / 'timeline.json', json.dumps({'slug': a.slug, 'title': ' '.join(title), 'fps': 30, 'total': 90,
        'segments': [{'shot': 'S1', 'a': 0, 'b': 90, 't0': 0, 't1': 90}], 'shots': [{'id': 'S1', 'size': 'medium', 'key': 30, 'len': 90, 'first': 0}], 'fx': [], 'audio': {}}, ensure_ascii=False, indent=1) + '\n')
    write(ep / 'shots.tsx', f"""import React from 'react';
import {{ Hero, basePose, alive, talkAt, camLive, ShotProps, VoiceWord }} from '@engine';
import {{ LOOKS }} from '../../looks';
import WORDS_JSON from './words.json';

// {a.slug}: every shot is a pure function of its own clock t; f is the global frame (for lip-sync).
const WORDS = WORDS_JSON as VoiceWord[];

export const S1: React.FC<ShotProps> = ({{ t, f }}) => (
  <g transform={{camLive(t, 960, 540, 1)}}>
    <rect x={{-200}} y={{-200}} width={{2400}} height={{1500}} fill="#DDE3EA" />
    <Hero look={{LOOKS.lead}} pose={{{{ ...alive({{ ...basePose, x: 960, y: 620, scale: 1.6 }}, t, 3), talk: talkAt(WORDS, f, 'lead') }}}} />
  </g>
);
""")
    write(ep / 'index.tsx', f"""import React from 'react';
import {{ defineEpisode, Timeline }} from '@engine';
import timeline from './timeline.json';
import * as shots from './shots';

export const {var} = defineEpisode('{camel}', {{
  timeline: timeline as Timeline,
  shots: shots as unknown as Record<string, React.FC<{{ t: number; len: number; f: number }}>>,
}});
""")
    nxt = f'write the script in {ep.relative_to(ROOT)}/episode.json (docs/script.md)'
print(f'\nNext: {nxt}, then npm run check -- {a.slug}')
