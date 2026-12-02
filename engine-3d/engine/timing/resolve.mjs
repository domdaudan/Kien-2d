// One source of timing: story.json + voice/words.json -> timeline.resolved.json, read by the visuals and the audio.
import crypto from "node:crypto";

const wordAt = (words, ref, where) => {
  const m = /^(s[^.]+)\.w(\d+)$/.exec(ref);
  if (!m) throw new Error(`${where}: bad anchor "${ref}", expected s<sentence>.w<word>`);
  if (!words) throw new Error(`${where}: anchor ${ref} needs voice/words.json`);
  const word = words.sentences.find((s) => s.id === m[1])?.words[Number(m[2]) - 1];
  if (!word) throw new Error(`${where}: anchor ${ref} is not in words.json`);
  return word;
};

/** Anchor -> { frame, second }. An anchor is a frame, {t}, "s8.w5", or {at, offset}. */
const resolveAnchor = (a, fps, words, where) => {
  if (typeof a === "number") return { frame: a, second: a / fps };
  if (typeof a === "string") { const s = wordAt(words, a, where).s; return { frame: Math.round(s * fps), second: s }; }
  if (a && typeof a.t === "number") return { frame: Math.round(a.t * fps), second: a.t };
  if (a && a.at !== undefined) {
    const r = resolveAnchor(a.at, fps, words, where), off = a.offset ?? 0;
    return { frame: r.frame + off, second: r.second + off / fps };
  }
  throw new Error(`${where}: bad anchor ${JSON.stringify(a)}`);
};

const voiceEnd = (words) => (words ? Math.max(0, ...words.sentences.flatMap((s) => s.words.map((w) => w.e))) : 0);

const resolveTotal = (story, words) => {
  if (typeof story.total === "number") return story.total;
  if (typeof story.total?.after_voice !== "number") throw new Error(`total: bad value ${JSON.stringify(story.total)}`);
  if (!words) throw new Error("total: after_voice needs voice/words.json");
  return Math.ceil(voiceEnd(words) * story.fps) + story.total.after_voice;
};

export const resolveTimeline = (story, words) => {
  const { fps } = story, total = resolveTotal(story, words), end = voiceEnd(words);
  if (end * fps > total) throw new Error(`voice lasts ${end} s but total is ${total} frames (${total / fps} s): extend total`);

  const starts = story.shots.map((s) => resolveAnchor(s.at, fps, words, `shot ${s.id}`).frame);
  starts.forEach((a, i) => {
    if (i > 0 && a <= starts[i - 1]) throw new Error(`shot ${story.shots[i].id} starts at frame ${a}, not after shot ${story.shots[i - 1].id} at ${starts[i - 1]}`);
    if (a >= total) throw new Error(`shot ${story.shots[i].id} starts at frame ${a}, past total ${total}`);
  });
  const shots = story.shots.map(({ at, ...s }, i) => ({ ...s, a: starts[i], b: i + 1 < starts.length ? starts[i + 1] : total }));

  const events = {}, seconds = {};
  for (const [name, anchor] of Object.entries(story.events ?? {})) {
    const r = resolveAnchor(anchor, fps, words, `event ${name}`);
    events[name] = r.frame; seconds[name] = r.second;
  }
  const texts = (story.texts ?? []).map(({ at, until, dur, ...cue }, i) => {
    const where = `text "${cue.text}"`, a = resolveAnchor(at, fps, words, where).frame;
    if (until === undefined && dur === undefined) throw new Error(`${where}: needs until or dur`);
    const b = until !== undefined ? resolveAnchor(until, fps, words, where).frame : a + dur;
    if (b <= a) throw new Error(`${where}: ends at frame ${b}, before it starts at ${a}`);
    const steps = cue.steps?.map(({ at: stepAt, ...step }) => ({ ...step, f: resolveAnchor(stepAt, fps, words, where).frame }));
    return { ...cue, ...(steps ? { steps } : {}), a, b };
  });
  const flash = story.flash === null || story.flash === undefined ? null : resolveAnchor(story.flash, fps, words, "flash").frame;
  return { fps, total, duration: total / fps, shots, xfade: story.xfade ?? {}, flash, events, seconds, texts };
};

/** SHA-256 over both sources, length-prefixed so the boundary between them counts. Must match engine/audio/timing.py. */
export const timelineHash = (storyText, wordsText) => {
  const h = crypto.createHash("sha256");
  for (const text of [storyText, wordsText ?? ""]) {
    const b = Buffer.from(text, "utf8");
    h.update(`${b.length}:`); h.update(b);
  }
  return h.digest("hex");
};
