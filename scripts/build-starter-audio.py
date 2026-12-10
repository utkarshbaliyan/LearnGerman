#!/usr/bin/env python3
"""Generate Frau Weber neural German speech MP3s for every clickable item on
/video-course/first-week (Alphabet, Special Letters, Numbers, Survival Phrases,
224 Core A1 Words, and Practice Sentences) and register them in
app/video-course/data/audio-map.json.

Uses LeseLaut's unified neural_voices.py (Edge Neural Studio TTS, Frau Weber 'T').
Usage: .local-piper/qwen-venv/bin/python scripts/build-starter-audio.py
"""
from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VOICES_DIR = ROOT / "youtube-course/production/voices"
sys.path.insert(0, str(VOICES_DIR))

import neural_voices as nv  # noqa: E402

STARTER_JSON = ROOT / "app/video-course/data/first-week-starter.json"
AUDIO_MAP_JSON = ROOT / "app/video-course/data/audio-map.json"
OUT_MP3_DIR = ROOT / "public/video-course/audio"
OUT_MP3_DIR.mkdir(parents=True, exist_ok=True)


def web_key(who: str, text: str) -> str:
    return hashlib.md5(f"{who}|de|{text}".encode("utf-8")).hexdigest()[:16]


def spoken_german(display: str) -> str:
    """Turn a display entry like 'Ich heiße …' or 'mein / meine' into natural spoken German."""
    t = re.sub(r"\s*\(.*?\)\s*", " ", display).strip()
    # Replace placeholder ellipsis in survival phrases with natural phrasing
    replacements = {
        "Ich heiße …": "Ich heiße Anna.",
        "Ich komme aus …": "Ich komme aus Deutschland.",
        "Ich wohne in …": "Ich wohne in München.",
        "Wie sagt man … auf Deutsch?": "Wie sagt man das auf Deutsch?",
    }
    if t in replacements:
        return replacements[t]
    parts = [p.replace("…", "").strip() for p in re.split(r"\s*/\s*|\s*—\s*", t) if p.strip()]
    joined = ". ".join(p.rstrip(".!?") + (p[-1] if p[-1] in ".!?" else "") for p in parts)
    if joined and joined[-1] not in ".!?":
        joined += "."
    return joined


def collect_display_texts(data: dict) -> list[str]:
    texts: list[str] = []
    for a in data["alphabet"]:
        texts.append(re.sub(r"\s*\(.*?\)\s*", "", a["example"]).strip())
    for s in data["specialLetters"]:
        texts.append(s["example"].split(",")[0].strip())
    for n in data["numbers"]["zeroToTwelve"]:
        texts.append(n["de"])
    for n in data["numbers"]["teens"]:
        texts.append(n["de"])
    for n in data["numbers"]["tens"]:
        texts.append(n["de"])
    for n in data["numbers"]["reverseExamples"]:
        texts.append(n["de"])
    for p in data["survivalPhrases"]:
        texts.append(p["de"])
    for g in data["vocabGroups"]:
        for w in g["words"]:
            texts.append(w["de"])
        for s in g["sentences"]:
            texts.append(s["de"])
    # Preserve order, deduplicate
    seen = set()
    unique = []
    for t in texts:
        if t and t not in seen:
            seen.add(t)
            unique.append(t)
    return unique


def wav_to_mp3(wav_path: Path, mp3_path: Path) -> None:
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(wav_path),
            "-af", "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,apad=pad_dur=0.12,loudnorm=I=-18:TP=-2",
            "-ac", "1", "-ar", "24000", "-b:a", "40k",
            str(mp3_path),
        ],
        check=True,
    )


def main() -> None:
    data = json.loads(STARTER_JSON.read_text("utf-8"))
    audio_map: dict[str, str] = json.loads(AUDIO_MAP_JSON.read_text("utf-8"))
    displays = collect_display_texts(data)

    missing_items: list[tuple[str, str, str]] = []  # (map_id, display, spoken)
    reused = 0
    for disp in displays:
        map_id = f"T|{disp}"
        existing_k = audio_map.get(map_id)
        if existing_k and (OUT_MP3_DIR / f"{existing_k}.mp3").exists():
            reused += 1
            continue
        missing_items.append((map_id, disp, spoken_german(disp)))

    print(f"Total starter audio items: {len(displays)} ({reused} already in audio-map, {len(missing_items)} to generate)", flush=True)

    if missing_items:
        # Synthesize all missing lines in parallel using Frau Weber ('T') German neural voice
        batch = [("T", "de", spoken, 1.0) for (_, _, spoken) in missing_items]
        nv.synthesize_batch(batch, max_concurrency=4)

        encoded = 0
        for map_id, disp, spoken in missing_items:
            wav_path = nv.ensure_clip("T", "de", spoken, speed=1.0)
            k = web_key("T", disp)
            mp3_path = OUT_MP3_DIR / f"{k}.mp3"
            wav_to_mp3(wav_path, mp3_path)
            audio_map[map_id] = k
            encoded += 1
        print(f"Encoded {encoded} new MP3s into {OUT_MP3_DIR.relative_to(ROOT)}", flush=True)

    AUDIO_MAP_JSON.write_text(json.dumps(dict(sorted(audio_map.items())), indent=1, ensure_ascii=False) + "\n", encoding="utf-8")

    # Verify 100% coverage
    still_missing = [d for d in displays if f"T|{d}" not in audio_map or not (OUT_MP3_DIR / f"{audio_map[f'T|{d}']}.mp3").exists()]
    print(f"Verification: {len(displays) - len(still_missing)}/{len(displays)} items have live MP3 recordings.", flush=True)
    if still_missing:
        print("MISSING:", still_missing[:10], flush=True)
        sys.exit(1)


if __name__ == "__main__":
    main()
