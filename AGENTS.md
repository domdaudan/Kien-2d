# Kien-2d: the 2D video studio

Makes animated videos, in Vietnamese by default, in two proven forms. The user usually writes in Vietnamese: reply in Vietnamese.
Run studio commands from `studio/`, 3D renders from `engine-3d/`.

| Form | `render` | Guide |
|---|---|---|
| "đi phố": landscape webtoon, AI-drawn characters and settings moved by code, walking, talking | `puppet` | `studio/docs/dang-doi-thuong.md` |
| "môn đăng hộ đối": vertical, two code-drawn chibi characters arguing in a 3D park, captions | `3d-cards` | `studio/docs/dang-chibi-3d.md` |

`vector` (code-drawn stick figures and diagrams, `studio/docs/vector/`, `studio/docs/what-if.md`) also exists, less tested.

## The layout, and the rules that keep it clean

| Place | What goes there | Never |
|---|---|---|
| `studio/` | Engine, scripts, `schema/` (forms and styles), `docs/` | Anything about one topic, character or place |
| `engine-3d/` | The 3D engine and the park scene; finds `3d-cards` episodes in `projects/` by itself | One episode's data |
| `library/` | What every project shares: `sfx/`, `voices/`, `fonts/` | One project's art |
| `projects/<project>/` | `project.json`, `bible.md`, `cast/` or `cast.ts`, `scenes/`, `props/`, `episodes/<slug>/` | Generic code other projects need |
| `tools/` | ComfyUI and its models (installed by `./cai-dat.sh`, not in git) | Your own code |
| `studio/out/` | Renders and trials: throwaway, not in git | Anything you need to keep |

1. **A new topic is only a new folder in `projects/`** (`npm run new`). If a video needs a generic feature, add it to `studio/` or `engine-3d/` with no project's name in it. `npm run doctor` fails if the engine names a project.
2. **One place for each fact.** Forms and styles are only in `schema/`; project settings only in `project.json`.
3. **Keep approved art with its recipe** (prompt and seed) in the project; trials stay in `out/`.
4. **The user picks the tools and the form for each project, before anything is made.** Say what each costs and what its licence allows; record the answer in `project.json` under `"tools"`.
5. **The user approves before the next step.** Script and storyboard (episode), style, cast, scenes (project): show them, and after a yes run `npm run approve`. `voice` refuses an unapproved script, `master` an unapproved storyboard. Never approve on the user's behalf. Ask at three moments only (the plan on paper, the pictures, the final video); decide and automate in between.

## Pipelines

Puppet ("đi phố"), from `studio/`:
```bash
npm run new -- <project> <slug> --form slice-of-life --style webtoon --render puppet
# cast and settings with npm run art / faces / prep / pose / guide / signs (docs/dang-doi-thuong.md), then the script:
npm run check -- <slug> && npm run approve -- <slug> script
npm run voice -- <slug>        # read what whisper heard
npm run direct -- <slug>       # shots from blocking + direction: no episode code
npm run plan -- <slug> && npm run typecheck
npm run stills -- <slug> && npm run board -- <slug>    # LOOK at every still
npm run approve -- <slug> storyboard
npm run sfx -- <slug> && npm run mix -- <slug> && npm run master -- <slug>
```

3D chibi ("môn đăng hộ đối"):
```bash
npm run new -- <project> <slug> --form drama --style doll --render 3d-cards    # in studio/
# looks in projects/<project>/cast.ts; script, sides, acting, light, exit in episode.json
npm run check -- <slug> && npm run approve -- <slug> script
npm run voice -- <slug>
# write "edit" (cuts on spoken words), then:
npm run plan -- <slug> && npm run sfx -- <slug> && npm run cards -- <slug>
cd ../engine-3d && npm run stills -- <slug>      # storyboard: studio/out/<slug>/storyboard3d.jpg
npm run render -- <slug>                          # studio/out/<slug>/<slug>-3d.mp4
```

## Rules

- Every fact is real: claim, working and source in `science` before it enters a script. Never invent a figure or a quote.
- Keys by name only (`ELEVENLABS_API_KEY` in `.env`); never print them. Sound comes from `library/sfx` first (0 credits); report credits if any were spent.
- Don't clone a real person's voice without consent. Use real people's photos for clothes and style only, not faces. Original stories and characters only.
- Find the cause before re-rendering. Run `npm run doctor` after structural work.

## What has been learned (puppet form)

- **While talking only the head moves; the body stays still.** Camera shake reads as the body moving: keep it off.
- **Moving shots stay above the waist; a shot that shows the feet holds the character still.** To arrive somewhere, cut to the characters already standing.
- **Arm gestures are drawn poses, not hinged limbs**, and pick ones that hide the fingers (arms crossed, behind the back, in pockets, holding something): every gesture that showed fingers failed. Redraw the whole shirt and both arms in one piece on a green backdrop (`--backdrop "#00A651"`), then `npm run pose`.
- **Never erase eyes with pixel filters** (black hair and black lashes cannot be told apart). Flawed art is redrawn, not retouched. Asking AI for big eyes gives creepy results.
- **Settings:** name the time and place (`"setting"` in project.json, `--project` on every `--scene`), or AI draws old Europe. Write each place's colours in its prompt. Draw 4-8 seeds and choose. Refine to 2688 px wide so close shots enlarge nothing, and crop at the shot's real zoom before calling a background good. AI cannot write Vietnamese: draw signs blank and add words with `npm run signs`, using names of no real business.
- **Walking:** arms swing about 15 degrees; side drawings face left; costumes must be simple or the side and front views stop matching. `"past"` (side view) has no moving mouth, so it carries thoughts; `"toward"` can talk.
- Stills cannot judge motion: only a playing clip can. Say what could not be checked. Renders overwrite the same file name: give a new name when the user compares versions.
- The whisper check can miss a word, and `...` confuses the voice model: read what whisper heard, and have the user listen.

## What has been learned (3D chibi form)

- One face and one arm pose per line for each person, changed at most twice inside a line on a spoken word (`beats`). Light acting reads better than busy acting.
- Cut on words: about 20-29 cuts a minute, median shot 1.6-2.1 s (measured on the genre). Keep `XK`/`XL` extreme close-ups for the strongest one or two moments.
- The 3D engine's versions are pinned (Remotion 4.0.250, three 0.169.0, React Three Fiber 9.8.2): don't upgrade one alone.
