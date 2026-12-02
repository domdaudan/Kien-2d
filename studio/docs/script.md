# The script: choose a form first

Every episode starts by choosing a `form` in `episode.json`. The form sets the structure, the tone and what evidence the
script needs. **Nothing fantastical goes in unless the idea asks for it**: no powers, glitches or twists are added to make a
real topic "more exciting". If a topic fits none of these, write down the structure you will use and set `"form": "custom"`.

## Rules for every form

- **The first five seconds make a promise:** a question, a conflict or a striking true thing the rest of the video pays off.
- **Every line is a picture.** If nothing can be shown for a line, rewrite it or give it a graphic.
- **One idea per line;** short sentences you can read aloud in one breath. Vary the rhythm.
- **Facts are real.** Any claim about the world (a number, a study, a date, a person's history) goes in `science` first:
  claim, working, source. Fiction doesn't need sources, but a real fact inside fiction does. Never invent a figure or a quote.
- **Match the voice to the audience.** Second person ("bạn") is one option, not the default.
- **Respect real people and sensitive topics.** Don't invent words or events for a real person. Health, law and money content
  informs and doesn't prescribe; say when something is uncertain.
- **The ending fits the form.** A cliffhanger is for serials. Otherwise end on a resolution, a takeaway or a clear next step.
- Original stories only: don't remake someone else's episode, brand or characters.

## The forms

| `form` | Use for | Structure | Ending |
|---|---|---|---|
| `drama` | Realistic relationships, family, work, school | Ordinary moment and what someone wants → obstacle → rising pressure → a choice that costs something → consequence | Resolution, or a question if serial |
| `slice-of-life` | Warm, funny or relatable daily moments | Familiar situation → small complication → escalation → a turn the viewer recognises | A smile or a quiet feeling |
| `comedy` | Sketches and jokes | Normal rule → break it → heighten three times → topper | The punchline, then stop |
| `explainer` | How or why something works, science, skills | A question people have → the common wrong answer → the real mechanism step by step → one example | The takeaway in one line |
| `documentary` | History, a place, a real event or person | A striking moment → background → sequence of events with dates → why it matters now | What it changed; what is still unknown |
| `list` | Tips, mistakes, top N | The problem and the promise → items, each with a concrete example, strongest last | A summary or one action |
| `story` | Fables, folk tales, adventure, sci-fi, fantasy | World and hero → what disrupts it → attempts that fail → the change → the new normal | The closing image or moral |
| `brand` | Introducing a school, product, event or campaign | The audience's need → what is offered, with proof → one real scene of use → what to do next | A clear call to action |
| `what-if` | Hypothetical premises | See `what-if.md`: cold open, premise and rule, fun, cost with a real fact | A question or cliffhanger |
| `custom` | Anything else | Write the beats in `structure` | As written |

## Length

Set `"target_seconds"`. Short social video usually runs 15-60 s, an episode 45-90 s, a long explainer several minutes. The
check below measures the words against it. Take the pace from the form: drama needs pauses, a list can move quickly.

## episode.json: the script part

```json
"form": "explainer",
"render": "vector",
"target_seconds": 60,
"audience": "học sinh cấp 3, chưa biết gì về chủ đề",
"topic": "Vì sao bầu trời màu xanh?",
"title": ["VÌ SAO BẦU TRỜI", "MÀU XANH?"],
"script": [{"beat": "question", "text": "Ánh nắng màu trắng. Vậy sao bầu trời lại xanh?"}],
"science": [{"claim": "...", "working": "...", "source": "..."}]
```
`title` is optional (omit the title card if the form doesn't want one). `power` belongs only to premises that have a power.

## Check before spending time on the voice

```bash
npm run check -- <slug>
```

## Staging: think it through before the storyboard
Decide where everyone stands in a scene before choosing shots, and write it in `blocking` and in each shot (`scripts/staging.py` lists the fields). `npm run check` stops on what cannot be true.
- **One scene, one axis.** People keep their side of the screen in every shot of the scene.
- **Facing each other:** front-view drawings look at the camera, so a shot of the two is a wide shot over one shoulder, never both facing the lens. Each has a different wall behind them.
- **Side by side:** both may face the camera, and neither shows their back.
- **Each shot follows from the last:** ask where the camera stands, who it sees, and what is behind them. If the answer changes between shots, something has to happen on screen to explain it.
- **Moving shots stay above the waist;** a shot showing the feet holds the character still. To arrive, cut to them already standing in the next place.
- **Walking:** a line said out loud on the move uses `"walk": "toward"`, where the mouth moves; `"past"` is the side view, for a thought over the picture.
