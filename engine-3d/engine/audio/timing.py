"""Reads timeline.resolved.json, the one source of timing shared with the visuals (engine/timing/resolve.mjs)."""
import hashlib
import json
import os
from dataclasses import dataclass


class StaleTimeline(RuntimeError):
    pass


@dataclass(frozen=True)
class Timeline:
    fps: int
    total: int
    dur: float
    shots: dict   # id -> (a, b, light, crowd)
    xfade: dict   # id -> frames
    events: dict  # name -> frame
    seconds: dict  # name -> seconds


def _read(path):
    with open(path, "rb") as f:
        return f.read()


def source_hash(video_dir: str) -> str:
    """Same bytes as timelineHash() in resolve.mjs: length-prefixed story.json, then words.json."""
    wp = os.path.join(video_dir, "voice", "words.json")
    h = hashlib.sha256()
    for raw in (_read(os.path.join(video_dir, "story.json")), _read(wp) if os.path.exists(wp) else b""):
        h.update(f"{len(raw)}:".encode())
        h.update(raw)
    return h.hexdigest()


def load(video_dir: str) -> Timeline:
    r = json.loads(_read(os.path.join(video_dir, "timeline.resolved.json")))
    if r["sourceHash"] != source_hash(video_dir):
        raise StaleTimeline(f"{video_dir}: timeline is stale, run node scripts/build-timeline.mjs {os.path.basename(video_dir.rstrip('/'))}")
    return Timeline(r["fps"], r["total"], r["total"] / r["fps"],
                    {s["id"]: (s["a"], s["b"], s["light"], s["crowd"]) for s in r["shots"]},
                    {int(k): v for k, v in r["xfade"].items()}, r["events"], r["seconds"])


def words(video_dir: str) -> list:
    """All words in spoken order: [{"w", "s", "e"}, ...]."""
    data = json.loads(_read(os.path.join(video_dir, "voice", "words.json")))
    return [w for s in data["sentences"] for w in s["words"]]
