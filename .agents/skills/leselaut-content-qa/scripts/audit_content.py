#!/usr/bin/env python3
"""
LeseLaut Pre-Publish 100-Point Content QA & Hard Promotion Gate (v2.0)
Evaluates Long-Form Courses, Podcasts, YouTube Shorts, IG Reels, Thumbnails & Captions across 8 pillars:
  1. Video Quality & Framing (15 pts)       - res, yuv420p, fps, bitrate, vertical letterbox bar detector
  2. 0-3s Hook & Opening Energy (15 pts)    - opening silence <= 0.3s, 0.2s->2.5s visual motion (SSIM)
  3. Retention & Camera Pacing (15 pts)     - scene-cut rhythm (catches both frozen slideshows & frantic cuts)
  4. Voice Clarity & Speech Fluency (15 pts) - median F0 (kid-pitch >240Hz) + FULL-track fluency.py scan:
                                              vocal-band dropouts, hard cuts, clicks/pops, clipping bursts.
                                              Fail-closed: a missing/failed analyzer is a P0 blocker.
  5. Music, Stereo & Audio Eng. (15 pts)    - 48kHz, stereo 2ch, -14 LUFS, <=-1.0 dBTP, healthy LRA, dead air
  6. Length & Format Discipline (10 pts)    - v2 Course 10-13.5m, Podcast 11-18.5m, Short 10-30s, IG 10-25s
  7. Packaging, Metadata & Hygiene (10 pts) - thumbnail size, caption leaks, Tag X/60, ManyChat, leselaut.com
  8. Viral Potential Readiness (5 pts)      - composite viral readiness bonus

Hard Gate (--promote <ready_dir>):
  ONLY promotes assets scoring >= 85/100 with ZERO P0 blockers.
  Any asset < 85 or with a P0 blocker is HELD and NOT copied to ready-to-post (exits with code 2).
"""

import argparse
import datetime
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

VIDEO_EXTS = {".mp4", ".mov", ".mkv", ".webm"}
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}
TEXT_EXTS = {".txt", ".md"}
CURRENT_GATE_VERSION = "2.2"
MIN_SHIP_SCORE = 85
VERTICAL_MAX_S = 54.0
VERTICAL_TYPES = {"yt-short", "ig-reel-tier1", "ig-reel-tier2", "fb-reel"}
SKIP_AUDIO_BLOCKER = "Audio analysis skipped (--skip-audio): diagnostic run ineligible for SHIP/promotion"
VERIFICATION_CHECKS = ("audio_verified", "fluency_verified", "pitch_verified", "loudness_verified", "visual_verified")

BANNED_IG_PHRASES = [
    r"watch on youtube",
    r"link in description",
    r"full video in description",
    r"subscribe to",
    r"tag\s+\d+/60",
]

BANNED_MONETIZATION_PHRASES = [
    r"all pdfs.*free forever",
    r"everything.*free forever",
    r"100% free forever",
]

MANYCHAT_KEYWORDS = {"A1", "CASH", "RENT", "TAX", "SURVIVE", "WORDS", "ROAST", "PDF", "QUIZ"}
REPO_ROOT = Path(__file__).resolve().parents[4]
QWEN_PY = REPO_ROOT / ".local-piper/qwen-venv/bin/python"
PITCH_PY = REPO_ROOT / "youtube-course/production/voices/pitch.py"
FLUENCY_PY = REPO_ROOT / "youtube-course/production/voices/fluency.py"

ANALYZER_FAIL_MSG = "Audio/speech fluency analyzer failed to run — cannot verify speech integrity"
FLUENCY_REQUIRED_KEYS = (
    "voiced_minutes", "micro_dropouts", "micro_dropouts_per_min", "hard_cuts", "hard_cuts_per_min",
    "clicks_pops", "clicks_pops_per_min", "clipping_bursts", "scanned_s",
)
PITCH_SCAN_S = 180          # F0 median is stable after 3 minutes; fluency always scans the full track
ANALYZER_TIMEOUT_S = 900
SPOT_CHECK_S = 5.0


def run_cmd(cmd: List[str]) -> Tuple[int, str, str]:
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    return proc.returncode, proc.stdout, proc.stderr


def run_analyzer(cmd: List[str], timeout: int = ANALYZER_TIMEOUT_S) -> Tuple[int, str, str]:
    """Like run_cmd, but a timeout or missing executable becomes a non-zero result (never a crash)."""
    try:
        proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                              stdin=subprocess.DEVNULL, timeout=timeout)
        return proc.returncode, proc.stdout, proc.stderr
    except subprocess.TimeoutExpired:
        return 124, "", f"timed out after {timeout}s"
    except OSError as exc:
        return 127, "", str(exc)


def _short(text: str, limit: int = 160) -> str:
    text = " ".join((text or "").split())
    return text if len(text) <= limit else text[: limit - 1] + "…"


def _missing_tools(*paths: Path) -> List[str]:
    missing = []
    for p in paths:
        if not p.exists():
            try:
                missing.append(str(p.relative_to(REPO_ROOT)))
            except ValueError:
                missing.append(str(p))
    return missing


def run_fluency(media: Path) -> Tuple[Optional[Dict[str, Any]], Optional[str]]:
    """Run fluency.py over the FULL audio track of `media`. Returns (result, error); exactly one is None."""
    missing = _missing_tools(QWEN_PY, FLUENCY_PY)
    if missing:
        return None, f"missing {', '.join(missing)}"
    rc, out, err = run_analyzer([str(QWEN_PY), str(FLUENCY_PY), str(media)])
    if rc != 0:
        return None, f"fluency.py exited {rc}: {_short(err) or 'no error output'}"
    try:
        res = json.loads(out)
    except json.JSONDecodeError as exc:
        return None, f"fluency.py returned invalid JSON ({exc})"
    if not isinstance(res, dict):
        return None, "fluency.py returned non-object JSON"
    bad = [k for k in FLUENCY_REQUIRED_KEYS
           if not finite_number(res.get(k))]
    if bad:
        return None, f"fluency.py JSON missing/invalid keys: {', '.join(bad)} (outdated analyzer?)"
    if not isinstance(res.get("defect_timestamps"), list):
        return None, "fluency.py JSON missing defect_timestamps list"
    return res, None


def fluency_metrics(res: Dict[str, Any]) -> Dict[str, Any]:
    keys = FLUENCY_REQUIRED_KEYS + ("defect_timestamps", "worst_defect_s", "worst_defect_type")
    out = {k: res.get(k) for k in keys}
    out["fluency_scanned_s"] = out.pop("scanned_s")
    return out


def run_pitch(media: Path) -> Tuple[Optional[float], Optional[str], Optional[str]]:
    """Median F0 over the first PITCH_SCAN_S seconds. Returns (f0_hz, status, error)."""
    missing = _missing_tools(QWEN_PY, PITCH_PY)
    if missing:
        return None, None, f"missing {', '.join(missing)}"
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        tmp_wav = tf.name
    try:
        rc, _, err = run_analyzer(["ffmpeg", "-nostdin", "-y", "-v", "error", "-t", str(PITCH_SCAN_S), "-i", str(media),
                                   "-vn", "-ac", "1", "-ar", "24000", "-c:a", "pcm_s16le", tmp_wav])
        if rc != 0 or os.path.getsize(tmp_wav) <= 44:
            return None, None, f"could not extract audio for pitch.py (rc={rc}): {_short(err) or 'empty output'}"
        rc, out, err = run_analyzer([str(QWEN_PY), str(PITCH_PY), tmp_wav])
        if rc != 0:
            return None, None, f"pitch.py exited {rc}: {_short(err) or 'no error output'}"
        mp = re.search(r"F0\s*=\s*([0-9.]+)\s*Hz", out)
        if mp:
            return float(mp.group(1)), "OK", None
        if "NO_VOICE" in out:
            return None, "NO_VOICE", None
        return None, None, f"pitch.py produced unrecognised output: {_short(out) or 'empty'}"
    finally:
        if os.path.exists(tmp_wav):
            os.unlink(tmp_wav)


def ffprobe_json(path: Path) -> Dict[str, Any]:
    rc, out, err = run_cmd([
        "ffprobe", "-v", "error", "-print_format", "json",
        "-show_format", "-show_streams", str(path)
    ])
    if rc != 0:
        return {"error": err.strip()}
    try:
        return json.loads(out)
    except json.JSONDecodeError as e:
        return {"error": str(e)}


def detect_asset_type(path: Path, width: Optional[int], height: Optional[int], duration: Optional[float]) -> str:
    name = path.name.lower()
    ext = path.suffix.lower()
    if ext in TEXT_EXTS:
        if "chapter" in name:
            return "chapters"
        if "caption" in name or "upload" in name:
            return "caption"
        return "text"
    if ext in IMAGE_EXTS:
        if "community" in name:
            return "community"
        if "story" in name:
            return "story"
        if "carousel" in name or "slide" in name:
            return "carousel"
        if "thumb" in name or (width == 1280 and height == 720):
            return "thumbnail"
        if width and height and height > width:
            return "story" if abs(height / width - 16 / 9) < 0.1 else "carousel"
        return "thumbnail"
    if ext in VIDEO_EXTS:
        is_vertical = bool(width and height and height > width)
        if is_vertical:
            if "_fb" in name or "fb_reel" in name or "fb-reel" in name:
                return "fb-reel"
            if "_ig" in name or "trial" in name:
                if any(k in name for k in ["literal", "pov", "brezel", "roast", "trial"]):
                    return "ig-reel-tier1"
                return "ig-reel-tier2"
            if any(k in name for k in ["literal_", "pov_", "brezel_", "ig_"]):
                return "ig-reel-tier1"
            return "yt-short"
        else:
            if "compilation" in name or (duration and duration > 2400):
                return "compilation"
            if "podcast" in name or re.search(r"[ab][12]-p\d+", name):
                return "podcast"
            return "course"
    return "unknown"


def analyze_audio(path: Path, audio_duration: float = 0.0) -> Dict[str, Any]:
    metrics: Dict[str, Any] = {}
    rc, _, err = run_cmd([
        "ffmpeg", "-hide_banner", "-nostats", "-i", str(path),
        "-af", "loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json",
        "-f", "null", "-"
    ])
    m = re.search(r"\{\s*\"input_i\"[\s\S]*?\}", err)
    if rc == 0 and m:
        try:
            ln = json.loads(m.group(0))
            metrics["lufs"] = float(ln["input_i"]) if ln.get("input_i") not in (None, "-inf") else None
            metrics["true_peak_db"] = float(ln["input_tp"]) if ln.get("input_tp") not in (None, "-inf") else None
            metrics["lra"] = float(ln["input_lra"]) if ln.get("input_lra") not in (None, "-inf") else None
        except (ValueError, KeyError, json.JSONDecodeError):
            pass

    silence_rc, _, err2 = run_cmd([
        "ffmpeg", "-hide_banner", "-nostats", "-i", str(path),
        "-af", "silencedetect=noise=-35dB:d=0.4",
        "-f", "null", "-"
    ])
    starts = [float(x) for x in re.findall(r"silence_start:\s*([0-9.]+)", err2)]
    ends_durs = [(float(e), float(d)) for e, d in re.findall(r"silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)", err2)]
    opening_silence = ends_durs[0][1] if (starts and starts[0] < 0.15 and ends_durs) else 0.0
    max_mid_silence = 0.0
    for idx, (_, dur) in enumerate(ends_durs):
        if idx == 0 and starts and starts[0] < 0.15:
            continue
        max_mid_silence = max(max_mid_silence, dur)
    metrics["opening_silence_s"] = round(opening_silence, 2)
    metrics["max_mid_silence_s"] = round(max_mid_silence, 2)
    metrics["silence_count"] = len(ends_durs)

    # Voice pitch (median F0, first PITCH_SCAN_S seconds) + full-track speech integrity scan.
    # Fail closed: any missing/failed analyzer is recorded in analyzer_errors and becomes a P0.
    errors = ["silencedetect failed"] if silence_rc else []
    f0, pitch_status, pitch_err = run_pitch(path)
    if pitch_err:
        errors.append(f"pitch.py: {pitch_err}")
    else:
        metrics["pitch_status"] = pitch_status
        metrics["pitch_scan_s"] = PITCH_SCAN_S
        if f0 is not None:
            metrics["median_f0_hz"] = round(f0, 1)

    fres, fluency_err = run_fluency(path)
    if fres is not None and audio_duration > 0:
        scanned = float(fres["scanned_s"])
        if scanned < audio_duration - max(1.0, 0.02 * audio_duration):
            fluency_err = f"fluency.py scanned only {scanned:.1f}s of {audio_duration:.1f}s audio"
    if fluency_err:
        errors.append(f"fluency.py: {fluency_err}")
    else:
        metrics.update(fluency_metrics(fres))
    metrics["analyzer_errors"] = errors
    return metrics


def _times_for(defects: Any, kind: str) -> str:
    times = [d.get("time", "?") for d in (defects or []) if isinstance(d, dict) and d.get("type") == kind]
    return ", ".join(times) if times else "timestamps unavailable"


def evaluate_speech_integrity(fm: Dict[str, Any], label: str = "") -> Tuple[List[str], List[str], List[str], int]:
    """Pillar-4 speech-integrity thresholds. Returns (p0, p1, fixes, points_to_deduct)."""
    p0: List[str] = []
    p1: List[str] = []
    fixes: List[str] = []
    deduct = 0
    pre = f"[{label}] " if label else ""
    ts = fm.get("defect_timestamps")

    clips = int(fm.get("clipping_bursts") or 0)
    if clips > 0:
        p0.append(f"{pre}Digital audio clipping/distortion detected: {clips} burst(s) of >= 4 samples at >= 0.99 FS "
                  f"at {_times_for(ts, 'clipping_burst')}")
        fixes.append("Lower voice/mix gain before the limiter (ceiling 0.88, loudnorm TP=-1.5) and re-render — never hard-clip")
        deduct += 8

    drop_pm = float(fm.get("micro_dropouts_per_min") or 0.0)
    drops = int(fm.get("micro_dropouts") or 0)
    if drop_pm > 3.0:
        p0.append(f"{pre}Choppy/broken speech: {drops} vocal-band micro-dropouts ({drop_pm}/min > 3.0/min) "
                  f"at {_times_for(ts, 'micro_dropout')}")
        fixes.append("Re-render affected lines with neural_voices.py (zero 4-bit Qwen dropouts & zero ffmpeg atempo)")
        deduct += 8
    elif drop_pm > 1.5:
        p1.append(f"{pre}Elevated speech micro-dropouts ({drop_pm}/min > 1.5/min) at {_times_for(ts, 'micro_dropout')}")
        deduct += 3

    cut_pm = float(fm.get("hard_cuts_per_min") or 0.0)
    cuts = int(fm.get("hard_cuts") or 0)
    if cut_pm > 3.0:
        p0.append(f"{pre}Abruptly cut/clipped word endings: {cuts} hard cuts ({cut_pm}/min > 3.0/min) "
                  f"at {_times_for(ts, 'hard_cut')}")
        fixes.append("Use neural_voices.trim_fade_norm with 110ms/200ms padding and cosine fades")
        deduct += 6
    elif cut_pm > 1.5:
        p1.append(f"{pre}Elevated hard-cut word endings ({cut_pm}/min > 1.5/min) at {_times_for(ts, 'hard_cut')}")
        deduct += 2

    click_pm = float(fm.get("clicks_pops_per_min") or 0.0)
    clicks = int(fm.get("clicks_pops") or 0)
    if click_pm > 2.0:
        p0.append(f"{pre}Digital clicks/pops/waveform discontinuities: {clicks} ({click_pm}/min > 2.0/min) "
                  f"at {_times_for(ts, 'click_pop')}")
        fixes.append("Crossfade every segment join (>= 5–10 ms) and fade clip starts/ends so no sample jumps remain")
        deduct += 6
    elif click_pm > 0.5:
        p1.append(f"{pre}Audible clicks/pops ({click_pm}/min > 0.5/min) at {_times_for(ts, 'click_pop')}")
        deduct += 2
    return p0, p1, fixes, deduct


def _clip_tag(seconds: float) -> str:
    s = max(0, int(seconds))
    return f"{s // 60:02d}m{s % 60:02d}s"


def extract_audio_spotchecks(path: Path, duration: float, frames_dir: Path,
                             worst: Optional[Tuple[Path, float, str]]) -> List[str]:
    """Up to 3 five-second WAV clips: opening 0-5s, midpoint, and the worst detected defect."""
    frames_dir.mkdir(parents=True, exist_ok=True)
    stem = re.sub(r"[^A-Za-z0-9._-]+", "_", path.stem)
    plan: List[Tuple[str, Path, float]] = [("audio_00_open_0-5s", path, 0.0)]
    if duration > 2 * SPOT_CHECK_S:
        mid = max(0.0, duration / 2 - SPOT_CHECK_S / 2)
        plan.append((f"audio_01_mid_{_clip_tag(mid)}", path, mid))
    if worst is not None:
        src, t, kind = worst
        start = max(0.0, t - SPOT_CHECK_S / 2)
        src_tag = "" if src == path else "dryvoice_"
        plan.append((f"audio_02_worst_{src_tag}{re.sub(r'[^a-z_]+', '', kind)}_{_clip_tag(t)}", src, start))
    saved: List[str] = []
    for label, src, start in plan[:3]:
        out = frames_dir / f"{stem}_{label}.wav"
        rc, _, _ = run_cmd(["ffmpeg", "-nostdin", "-y", "-v", "error", "-ss", f"{start:.3f}", "-t", f"{SPOT_CHECK_S:.1f}",
                            "-i", str(src), "-vn", "-c:a", "pcm_s16le", str(out)])
        if rc == 0 and out.exists():
            saved.append(str(out))
    return saved


def analyze_visual_dynamics(path: Path, asset_type: str, duration: float) -> Dict[str, Any]:
    """Measure (1) vertical letterbox bars, (2) 0.2s->2.5s hook visual motion (SSIM), (3) scene-change rhythm."""
    vis: Dict[str, Any] = {}
    is_vertical = asset_type in VERTICAL_TYPES

    # 1. Hook visual motion: SSIM between 0.2s and 2.5s frames (SSIM > 0.985 => frozen static title card!)
    if duration >= 2.6:
        with tempfile.TemporaryDirectory() as td:
            f0 = os.path.join(td, "f0.png")
            f1 = os.path.join(td, "f1.png")
            rc0, _, _ = run_cmd(["ffmpeg", "-y", "-v", "error", "-ss", "0.20", "-i", str(path), "-frames:v", "1", f0])
            rc1, _, _ = run_cmd(["ffmpeg", "-y", "-v", "error", "-ss", "2.50", "-i", str(path), "-frames:v", "1", f1])
            if rc0 == rc1 == 0 and os.path.exists(f0) and os.path.exists(f1):
                rc, _, err_s = run_cmd(["ffmpeg", "-hide_banner", "-i", f0, "-i", f1, "-lavfi", "ssim", "-f", "null", "-"])
                ms = re.search(r"All:([0-9.]+)", err_s)
                if rc == 0 and ms:
                    vis["hook_ssim"] = round(float(ms.group(1)), 4)

    # 2. Vertical letterbox bar detector (checks bottom 16% strip at 50% duration for uniform dead bar!)
    if is_vertical:
        ts_mid = max(0.5, duration * 0.5)
        rc, out_c, err_c = run_cmd([
            "ffmpeg", "-hide_banner", "-ss", f"{ts_mid:.2f}", "-t", "0.5", "-i", str(path),
            "-vf", "crop=iw:ih*0.16:0:ih*0.84,signalstats,metadata=print:file=-",
            "-frames:v", "1", "-f", "null", "-"
        ])
        meta_c = out_c + "\n" + err_c
        # Near-zero YMAX-YMIN spread (<4) in the bottom 16% = true solid letterbox bar!
        ymin = re.search(r"lavfi\.signalstats\.YMIN=(\d+)", meta_c)
        ymax = re.search(r"lavfi\.signalstats\.YMAX=(\d+)", meta_c)
        if rc == 0 and ymin and ymax:
            spread = int(ymax.group(1)) - int(ymin.group(1))
            vis["bottom_bar_spread"] = spread
            vis["letterboxed"] = spread < 4

    # 3. Scene-change / camera pacing rate (sample first 120s for speed)
    sample_dur = min(duration, 120.0)
    rc, _, err_sc = run_cmd([
        "ffmpeg", "-hide_banner", "-t", f"{sample_dur:.1f}", "-i", str(path),
        "-vf", "fps=2,scdet=t=8", "-f", "null", "-"
    ])
    cuts = re.findall(r"lavfi\.scd\.score:\s*([0-9.]+)", err_sc)
    if rc == 0:
        vis["cuts_sampled"] = len(cuts)
        vis["cuts_per_min"] = round(len(cuts) / max(0.1, sample_dur / 60.0), 1)
    return vis


def extract_frames(path: Path, asset_type: str, duration: float, frames_dir: Path, safe_zone_overlay: bool) -> List[str]:
    frames_dir.mkdir(parents=True, exist_ok=True)
    stem = re.sub(r"[^A-Za-z0-9._-]+", "_", path.stem)
    saved: List[str] = []
    if path.suffix.lower() in IMAGE_EXTS:
        if safe_zone_overlay and asset_type == "thumbnail":
            out = frames_dir / f"{stem}_safezone.png"
            vf = "scale=1280:720,drawbox=x=1040:y=610:w=240:h=110:color=red@0.45:t=fill"
            rc, _, _ = run_cmd(["ffmpeg", "-y", "-v", "error", "-i", str(path), "-vf", vf, str(out)])
            if rc == 0 and out.is_file():
                saved.append(str(out))
        return saved

    timestamps = [
        ("00_hook_0.2s", min(0.2, max(0.0, duration - 0.1))),
        ("01_hold_2.5s", min(2.5, max(0.0, duration - 0.1))),
        ("02_mid_50pct", max(0.0, duration * 0.5)),
        ("03_end_92pct", max(0.0, duration * 0.92)),
    ]
    is_vertical = asset_type in VERTICAL_TYPES
    for label, ts in timestamps:
        raw_out = frames_dir / f"{stem}_{label}.png"
        rc, _, _ = run_cmd(["ffmpeg", "-y", "-v", "error", "-ss", f"{ts:.2f}", "-i", str(path),
                            "-frames:v", "1", str(raw_out)])
        if rc == 0 and raw_out.is_file():
            saved.append(str(raw_out))
            if safe_zone_overlay and is_vertical:
                sz_out = frames_dir / f"{stem}_{label}_safezone.png"
                vf = (
                    "scale=1080:1920,"
                    "drawbox=x=0:y=0:w=1080:h=90:color=red@0.35:t=fill,"
                    "drawbox=x=0:y=1480:w=1080:h=440:color=red@0.35:t=fill,"
                    "drawbox=x=930:y=0:w=150:h=1920:color=red@0.35:t=fill"
                )
                rc, _, _ = run_cmd(["ffmpeg", "-y", "-v", "error", "-i", str(raw_out), "-vf", vf, str(sz_out)])
                if rc == 0 and sz_out.is_file():
                    saved.append(str(sz_out))
    return saved


def finite_number(value: Any) -> bool:
    return type(value) is int or (type(value) is float and math.isfinite(value))


def bound_sidecar(path: Path, kind: str) -> Any:
    stem = path.stem.lower()
    episode = re.search(r"(?:^|_)([abc][12][_-][ep]\d+|[em]\d+)(?=_|$)", stem)
    identities = {stem, stem.removeprefix("leselaut_")}
    episode_ids = set()
    if episode:
        ep_id = episode[1]
        episode_ids.update((ep_id, ep_id.replace("_", "-"), ep_id.replace("-", "_")))
        if re.fullmatch(r"[abc][12][_-]e\d+", ep_id):
            episode_ids.add(ep_id[3:])
        identities.update(episode_ids)
    matches = [p for p in path.parent.glob(f"*_{kind}.json")
               if p.stem.lower().removesuffix(f"_{kind}").removeprefix("leselaut_") in identities]
    if len(matches) != 1:
        raise ValueError(f"Expected one matching *_{kind}.json for {path.name}, found {len(matches)}")
    data = json.loads(matches[0].read_text(encoding="utf-8"))
    if isinstance(data, dict):
        if "asset_name" in data and data["asset_name"] != path.name:
            raise ValueError(f"{matches[0].name} asset_name does not match {path.name}")
        if "episode_id" in data and (
            not isinstance(data["episode_id"], str)
            or data["episode_id"].lower() not in episode_ids | identities
        ):
            raise ValueError(f"{matches[0].name} episode_id does not match {path.name}")
    return data


def verify_chapters(path: Path, duration: float) -> None:
    data = bound_sidecar(path, "chapters")
    chapters = data.get("chapters") if isinstance(data, dict) else data
    if not isinstance(chapters, list) or not chapters:
        raise ValueError("Expected a non-empty chapter list")
    previous = -1
    for chapter in chapters:
        if isinstance(chapter, dict):
            title = chapter.get("title")
            times = [chapter[key] for key in ("seconds", "start", "time_s") if key in chapter]
            if len(times) != 1:
                raise ValueError("Each chapter must have one timestamp")
            timestamp = times[0]
        elif isinstance(chapter, list) and len(chapter) == 2:
            timestamp, title = chapter
        else:
            raise ValueError("Invalid chapter entry")
        if not isinstance(title, str) or not title.strip():
            raise ValueError("Chapter title is empty or missing")
        if not finite_number(timestamp) or not (0 <= timestamp <= duration and timestamp > previous):
            raise ValueError("Chapter timestamps must be finite, in range, and strictly increasing")
        previous = timestamp


def verify_language_share(path: Path, allow_experimental: bool) -> None:
    report = bound_sidecar(path, "language_share")
    if not isinstance(report, dict):
        raise ValueError("Expected a language-share object")
    if report.get("asset_name") != path.name:
        raise ValueError(f"Language-share report missing or mismatched asset_name for {path.name}")
    ep_match = re.search(r"([abc][12][_-]p\d+)", path.stem, re.IGNORECASE)
    if ep_match:
        ep_val = report.get("episode_id")
        if not isinstance(ep_val, str) or ep_val.lower().replace("_", "-") != ep_match.group(1).lower().replace("_", "-"):
            raise ValueError(f"Language-share report missing or mismatched episode_id for {path.name}")
    whole = report.get("german_share_pct")
    first_pass = report.get("first_pass", {})
    if not isinstance(first_pass, dict):
        raise ValueError("Invalid first-pass language measurements")
    first = report.get("first_pass_german_pct", first_pass.get("german_share_pct"))
    if "german_share_pct" in first_pass and "first_pass_german_pct" in report:
        if first_pass["german_share_pct"] != report["first_pass_german_pct"]:
            raise ValueError("Contradictory first_pass_german_pct measurements")
    shares = [whole, first]
    if "german_share_pct" in first_pass:
        shares.append(first_pass["german_share_pct"])
    if any(not finite_number(share) or not 0 <= share <= 100 for share in shares):
        raise ValueError("Expected measured German percentages for the whole episode and first pass")

    mode = report.get("mode")
    if mode == "90_10":
        if not allow_experimental:
            raise ValueError("90_10 requires --allow-experimental-90-10")
        target = report.get("target_german_pct", 90)
        if (not finite_number(target) or not 90 <= target <= whole
                or report.get("passes_90_10_gate") is not True):
            raise ValueError("Experimental 90_10 language gate failed")
        return
    if mode != "german_only":
        raise ValueError("Expected german_only mode")

    other_speech = [report.get(key, 0) for key in
                    ("english_speech_s", "other_speech_s", "first_pass_english_speech_s", "first_pass_other_speech_s")]
    other_speech.extend(first_pass.get(key, 0) for key in ("english_speech_s", "other_speech_s"))
    flagged = report.get("flagged_lines", [])
    if (any(share != 100 for share in shares)
            or any(not finite_number(seconds) or seconds != 0 for seconds in other_speech)
            or not isinstance(flagged, list)
            or any(line in ("english_spoken_line", "possible_english_in_de") or
                   (isinstance(line, dict) and (line.get("reason") in ("english_spoken_line", "possible_english_in_de")
                                                or line.get("lang") == "en")) for line in flagged)
            or report.get("passes_pod01_gate") is not True):
        raise ValueError("German-only language gate failed")


def audit_video(path: Path, forced_type: Optional[str], frames_dir: Optional[Path],
                safe_zone_overlay: bool, skip_audio: bool, min_score: int,
                dry_voice: Optional[Dict[str, Any]] = None,
                allow_experimental_90_10: bool = False) -> Dict[str, Any]:
    probe = ffprobe_json(path)
    p0: List[str] = []
    p1: List[str] = []
    fixes: List[str] = []
    if "error" in probe:
        return {"file": str(path), "name": path.name, "type": "video", "status": "HOLD", "score": 0,
                "p0": [f"ffprobe failed: {probe['error']}"], "p1": [], "fixes": ["Re-encode damaged video file"]}

    vstream = next((s for s in probe.get("streams", []) if s.get("codec_type") == "video"), None)
    astream = next((s for s in probe.get("streams", []) if s.get("codec_type") == "audio"), None)
    fmt = probe.get("format", {})
    duration = float(fmt.get("duration", 0.0) or 0.0)
    if not math.isfinite(duration) or duration <= 0:
        raise ValueError("Invalid video duration")
    bitrate_kbps = round(float(fmt.get("bit_rate", 0.0) or 0.0) / 1000.0, 0)

    if not vstream:
        return {"file": str(path), "name": path.name, "type": "video", "status": "HOLD", "score": 0,
                "p0": ["No video stream found"], "p1": [], "fixes": ["Check ffmpeg render pipeline"]}

    width = int(vstream.get("width", 0))
    height = int(vstream.get("height", 0))
    pix_fmt = vstream.get("pix_fmt", "")
    r_fps = vstream.get("r_frame_rate", "0/1")
    try:
        num, den = r_fps.split("/")
        fps = round(float(num) / max(1.0, float(den)), 2)
    except Exception:
        fps = 0.0

    asset_type = forced_type or detect_asset_type(path, width, height, duration)
    is_vertical = asset_type in VERTICAL_TYPES

    # --- Pillar 1: Video Quality & Framing (15 pts) ---
    s_video = 15
    exp_w, exp_h = (1080, 1920) if is_vertical else (1920, 1080)
    if (width, height) != (exp_w, exp_h):
        p0.append(f"Wrong resolution {width}x{height} (expected {exp_w}x{exp_h})")
        fixes.append(f"Re-render at exact {exp_w}x{exp_h}")
        s_video -= 10
    if pix_fmt != "yuv420p":
        p0.append(f"Pixel format '{pix_fmt}' (must be yuv420p for mobile compatibility)")
        fixes.append("Pass -pix_fmt yuv420p to ffmpeg")
        s_video -= 5
    if not math.isfinite(fps) or fps <= 0.0:
        p0.append("Unreadable FPS (0.0); ffprobe r_frame_rate invalid")
        fixes.append("Inspect video stream metadata with ffprobe and re-render")
        s_video -= 10
    elif fps < 23.9:
        p0.append(f"Low FPS {fps} (must be >= 24)")
        s_video -= 5
    if bitrate_kbps < 400:
        p1.append(f"Very low video bitrate ({bitrate_kbps:.0f} kbps)")
        s_video -= 2

    vis = analyze_visual_dynamics(path, asset_type, duration)
    visual_verified = ("cuts_per_min" in vis and (duration < 2.6 or "hook_ssim" in vis)
                       and (not is_vertical or "letterboxed" in vis))
    if not visual_verified:
        p0.append("Could not verify visual dynamics")
    if vis.get("letterboxed"):
        p0.append(f"Dead vertical letterbox bar detected (bottom 16% spread={vis.get('bottom_bar_spread')})")
        fixes.append("Re-render using full-bleed 9:16 shorts.py (scale=1.78, zero navy bars)")
        s_video -= 8
    s_video = max(0, s_video)

    # --- Pillar 2: 0-3s Hook & Opening Energy (15 pts) ---
    s_hook = 15
    audio_metrics: Dict[str, Any] = {}
    if astream:
        sr = int(astream.get("sample_rate", 0))
        ch = int(astream.get("channels", 0))
        audio_metrics["sample_rate"] = sr
        audio_metrics["channels"] = ch
        if not skip_audio:
            try:
                audio_duration = float(astream.get("duration") or duration or 0.0)
            except (TypeError, ValueError):
                audio_duration = duration
            audio_metrics.update(analyze_audio(path, audio_duration))
    else:
        p0.append("No audio stream found")
        s_hook -= 15

    open_sil = audio_metrics.get("opening_silence_s", 0.0)
    if open_sil > 0.6:
        p0.append(f"Slow opening hook silence: {open_sil}s at 0:00 (must be <= 0.5s)")
        fixes.append("Remove leading silence/title card; start spoken dialogue or SFX at 0.0s")
        s_hook -= 10
    elif open_sil > 0.35:
        p1.append(f"Opening silence {open_sil}s (tighten to <= 0.3s)")
        s_hook -= 3
    hook_ssim = vis.get("hook_ssim")
    if hook_ssim is not None and hook_ssim > 0.985:
        p0.append(f"Frozen opening visual (0.2s->2.5s SSIM={hook_ssim} — looks like static title card)")
        fixes.append("Add immediate character action/animation or cut within first 2 seconds")
        s_hook -= 8
    s_hook = max(0, s_hook)

    # --- Pillar 3: Retention & Camera Pacing (15 pts) ---
    s_pacing = 15
    cpm = vis.get("cuts_per_min", 0.0)
    if duration >= 60 and cpm < 1.5:
        p1.append(f"Static visual slideshow risk ({cpm} visual shifts/min — aim for 4–20/min)")
        fixes.append("Add intentional scene cuts, zoom reveals, or recall cards every 10–15s")
        s_pacing -= 6
    elif cpm > 38.0:
        p1.append(f"Hyperactive camera/cut fatigue ({cpm} visual shifts/min — calm down camera movement)")
        fixes.append("Disable per-line auto_cam ping-pong; hold shots steady for 3–6s")
        s_pacing -= 5
    s_pacing = max(0, s_pacing)

    # --- Pillar 4: Voice Clarity, Adult Pitch & Speech Fluency (15 pts) ---
    s_voice = 15
    f0 = audio_metrics.get("median_f0_hz")
    if f0 is not None:
        if f0 > 240.0:
            p0.append(f"Kid-like squeaky voice pitch detected (median F0={f0} Hz > 240 Hz)")
            fixes.append("Re-render with unified neural_voices.py (LESELAUT_TTS=neural)")
            s_voice -= 10
        elif f0 > 225.0:
            p1.append(f"Slightly bright/high voice pitch (median F0={f0} Hz)")
            s_voice -= 3
    if astream and not skip_audio:
        errs = audio_metrics.get("analyzer_errors", [])
        if errs:
            p0.append(f"{ANALYZER_FAIL_MSG} ({'; '.join(errs)})")
            fixes.append("Restore .local-piper/qwen-venv (numpy + scipy), pitch.py and fluency.py, then re-run the gate")
            if any(e.startswith("fluency.py") for e in errs):
                s_voice -= 10
            if any(e.startswith("pitch.py") for e in errs):
                s_voice -= 5
        if "micro_dropouts_per_min" in audio_metrics:
            v_p0, v_p1, v_fix, v_ded = evaluate_speech_integrity(audio_metrics)
            p0.extend(v_p0)
            p1.extend(v_p1)
            fixes.extend(v_fix)
            s_voice -= v_ded
    if skip_audio:
        p0.append(SKIP_AUDIO_BLOCKER)
    if dry_voice is not None and not skip_audio:
        if dry_voice.get("error"):
            p0.append(f"[dry voice stem] {ANALYZER_FAIL_MSG} ({dry_voice['error']})")
            fixes.append("Fix the --dry-voice path/format or restore fluency.py, then re-run the gate")
            s_voice -= 10
        else:
            v_p0, v_p1, v_fix, v_ded = evaluate_speech_integrity(dry_voice["metrics"], "dry voice stem")
            p0.extend(v_p0)
            p1.extend(v_p1)
            fixes.extend(v_fix)
            s_voice -= v_ded
    s_voice = max(0, s_voice)

    # --- Pillar 5: Music, Stereo Mix & Audio Engineering (15 pts) ---
    s_audio = 15
    loudness_verified = not skip_audio and all(
        finite_number(audio_metrics.get(key)) for key in ("lufs", "true_peak_db")
    )
    if not skip_audio and not loudness_verified:
        p0.append("Loudness analysis failed to measure finite LUFS and true peak")
    if astream:
        sr = audio_metrics.get("sample_rate", 0)
        ch = audio_metrics.get("channels", 0)
        if sr != 48000:
            p1.append(f"Audio sample rate is {sr} Hz (standardize to 48000 Hz)")
            fixes.append("Pass -ar 48000 to ffmpeg")
            s_audio -= 3
        if ch < 2:
            p1.append("Mono audio (upgrade to stereo mix with tl.stereo_mix = True)")
            fixes.append("Enable tl.stereo_mix = True and lib_v2 stereo music beds")
            s_audio -= 4
        lufs = audio_metrics.get("lufs")
        tp = audio_metrics.get("true_peak_db")
        lra = audio_metrics.get("lra")
        mid_sil = audio_metrics.get("max_mid_silence_s", 0.0)
        if lufs is not None:
            if lufs < -18.0 or lufs > -10.5:
                p0.append(f"Extreme loudness {lufs:.1f} LUFS (must be within -18.0 to -10.5 LUFS)")
                fixes.append("Normalize with loudnorm=I=-14:TP=-1.5:LRA=11")
                s_audio -= 8
            elif not (-15.8 <= lufs <= -12.2):
                p1.append(f"Loudness {lufs:.1f} LUFS outside -14.0 ± 1.5 LUFS target")
                fixes.append("Normalize with loudnorm=I=-14:TP=-1.5:LRA=11")
                s_audio -= 4
        if tp is not None and tp > -0.5:
            p0.append(f"Audio clipping risk: True Peak {tp:.2f} dBTP > -0.5 dBTP")
            fixes.append("Lower limiter ceiling to 0.88 and loudnorm TP=-1.5")
            s_audio -= 6
        elif tp is not None and tp > -1.0:
            p1.append(f"True Peak {tp:.2f} dBTP slightly above -1.0 dBTP")
            s_audio -= 1
        if lra is not None and lra < 2.2 and duration > 30:
            p1.append(f"Over-compressed/flat mix (LRA={lra:.1f} LU)")
            s_audio -= 2
        if mid_sil > 3.5:
            p0.append(f"Long mid-video dead air: {mid_sil}s silence detected")
            fixes.append("Add subtle room ambience or shorten dead pause")
            s_audio -= 6
        elif mid_sil > 2.2 and is_vertical:
            p1.append(f"Short dead air in vertical clip ({mid_sil}s)")
            fixes.append("Extend background music bed under end card")
            s_audio -= 3
    else:
        s_audio = 0
    s_audio = max(0, s_audio)

    # --- Pillar 6: Length & Format Discipline (10 pts) ---
    s_len = 10
    if asset_type == "course":
        if duration < 510:  # < 8:30 loses YouTube mid-roll ads!
            p0.append(f"Course video too short ({duration/60:.1f}m < 8.5m mid-roll threshold)")
            fixes.append("Target 10:30–12:30 for mid-roll eligibility & full v2 story flow")
            s_len -= 7
        elif duration > 960:  # > 16m bloat
            p1.append(f"Course video long ({duration/60:.1f}m > 16m — retention drop-off risk)")
            fixes.append("Trim static vocab walls; move extra drills to leselaut.com")
            s_len -= 4
    elif asset_type == "podcast":
        if duration < 510 or duration > 1200:
            p1.append(f"Podcast duration {duration/60:.1f}m outside 8.5–20m sweet spot")
            s_len -= 3
    elif asset_type in VERTICAL_TYPES:
        if duration > VERTICAL_MAX_S:
            p0.append(f"Vertical video exceeds {VERTICAL_MAX_S:g}s hard cap ({duration:.2f}s)")
            fixes.append("Tighten beats to stay within 22–54s (Plan v3 / shorts_v3 contract)")
            s_len -= 7
        elif duration < 12:
            p1.append(f"Vertical duration {duration:.1f}s outside 15–54s Plan v3 sweet spot")
            s_len -= 3
    s_len = max(0, s_len)

    # --- Pillar 7: Packaging & Metadata (10 pts) ---
    s_pack = 10
    chapters_verified = False if asset_type in {"course", "podcast"} else None
    language_share_verified = False if asset_type == "podcast" else None
    if not is_vertical and asset_type in {"course", "podcast"}:
        # Check if a companion thumbnail exists in the same directory
        thumbs = [p for p in path.parent.iterdir() if p.is_file() and "thumb" in p.name.lower() and p.suffix.lower() in IMAGE_EXTS]
        if not thumbs:
            p1.append("No companion thumbnail found in bundle folder")
            fixes.append("Generate high-CTR v2 thumbnail via thumbs.py")
            s_pack -= 3
        try:
            verify_chapters(path, duration)
            chapters_verified = True
        except (OSError, ValueError) as exc:
            p0.append(f"Chapters: {exc}")
            fixes.append("Regenerate chapters from final approved render timeline")
            s_pack -= 5
        if asset_type == "podcast":
            try:
                verify_language_share(path, allow_experimental_90_10)
                language_share_verified = True
            except (OSError, ValueError) as exc:
                p0.append(f"POD-01: {exc}")
                s_pack -= 5
    if "tag" in path.name.lower() and "60" in path.name.lower():
        p0.append("Stale Tag/60 naming detected")
        s_pack -= 5
    s_pack = max(0, s_pack)

    # --- Pillar 8: Viral Potential Bonus (5 pts) ---
    s_viral = 5 if (not p0 and s_hook >= 13 and s_video >= 13 and s_voice >= 13) else (3 if not p0 else 0)

    total_score = s_video + s_hook + s_pacing + s_voice + s_audio + s_len + s_pack + s_viral
    extracted = extract_frames(path, asset_type, duration, frames_dir, safe_zone_overlay) if frames_dir else []
    audio_clips: List[str] = []
    if frames_dir and astream:
        worst: Optional[Tuple[Path, float, str]] = None
        mix_ts = audio_metrics.get("defect_timestamps") or []
        dry_ts = ((dry_voice or {}).get("metrics") or {}).get("defect_timestamps") or []
        if mix_ts:
            worst = (path, float(mix_ts[0].get("seconds", 0.0)), str(mix_ts[0].get("type", "defect")))
        elif dry_ts and dry_voice:
            worst = (Path(dry_voice["path"]), float(dry_ts[0].get("seconds", 0.0)), str(dry_ts[0].get("type", "defect")))
        audio_clips = extract_audio_spotchecks(path, duration, frames_dir, worst)
    if frames_dir and len(extracted) != (8 if is_vertical and safe_zone_overlay else 4):
        p0.append("Could not export all review frames")
    if frames_dir and astream and len(audio_clips) != 1 + (duration > 2 * SPOT_CHECK_S) + (worst is not None):
        p0.append("Could not export all listening clips")

    fluency_verified = (not skip_audio and "fluency_scanned_s" in audio_metrics
                        and (dry_voice is None or not dry_voice.get("error")))
    pitch_verified = (not skip_audio and audio_metrics.get("pitch_status") == "OK"
                      and finite_number(audio_metrics.get("median_f0_hz")))
    if not skip_audio and not pitch_verified:
        p0.append("Could not verify voice pitch")
    if not skip_audio and not fluency_verified:
        p0.append("Could not verify full-track speech fluency")
    if p0 or total_score < 70:
        status = "HOLD"
    elif total_score < min_score:
        status = "POLISH"
    else:
        status = "SHIP"

    result = {
        "file": str(path),
        "name": path.name,
        "type": asset_type,
        "status": status,
        "score": total_score,
        "pillars": {
            "video_quality": f"{s_video}/15",
            "hook_0_3s": f"{s_hook}/15",
            "retention_pacing": f"{s_pacing}/15",
            "voice_clarity": f"{s_voice}/15",
            "music_audio": f"{s_audio}/15",
            "length": f"{s_len}/10",
            "packaging": f"{s_pack}/10",
            "viral_ready": f"{s_viral}/5",
        },
        "resolution": f"{width}x{height}",
        "fps": fps,
        "duration_s": round(duration, 2),
        "checks": {
            "skip_audio": skip_audio,
            "audio_verified": fluency_verified and pitch_verified and loudness_verified
                              and not bool(audio_metrics.get("analyzer_errors")),
            "fluency_verified": fluency_verified,
            "pitch_verified": pitch_verified,
            "loudness_verified": loudness_verified,
            "visual_verified": visual_verified,
            "chapters_verified": chapters_verified,
            "language_share_verified": language_share_verified,
        },
        "audio": audio_metrics,
        "visual": vis,
        "p0": p0,
        "p1": p1,
        "fixes": list(dict.fromkeys(fixes)),
        "frames": extracted,
        "audio_clips": audio_clips,
    }
    if dry_voice is not None:
        result["dry_voice"] = dry_voice
    return result


def audit_image(path: Path, forced_type: Optional[str], frames_dir: Optional[Path], safe_zone_overlay: bool) -> Dict[str, Any]:
    probe = ffprobe_json(path)
    p0: List[str] = []
    p1: List[str] = []
    fixes: List[str] = []
    if "error" in probe:
        return {"file": str(path), "name": path.name, "type": "image", "status": "HOLD", "score": 0,
                "p0": [f"ffprobe failed: {probe['error']}"], "p1": [], "fixes": []}
    vstream = next((s for s in probe.get("streams", []) if s.get("codec_type") == "video"), None)
    width = int(vstream.get("width", 0)) if vstream else 0
    height = int(vstream.get("height", 0)) if vstream else 0
    size_kb = round(path.stat().st_size / 1024.0, 1)
    asset_type = forced_type or detect_asset_type(path, width, height, None)
    score = 100
    if asset_type == "thumbnail":
        if (width, height) != (1280, 720):
            p0.append(f"Thumbnail resolution {width}x{height} (must be 1280x720)")
            score -= 35
        if size_kb > 2048:
            p0.append(f"Thumbnail too large ({size_kb} KB > 2048 KB YouTube limit)")
            score -= 25
    status = "HOLD" if p0 else ("POLISH" if p1 else "SHIP")
    extracted = extract_frames(path, asset_type, 0.0, frames_dir, safe_zone_overlay) if frames_dir else []
    return {
        "file": str(path), "name": path.name, "type": asset_type, "status": status, "score": max(0, score),
        "resolution": f"{width}x{height}", "size_kb": size_kb, "p0": p0, "p1": p1, "fixes": fixes, "frames": extracted,
    }


def audit_caption(path: Path) -> Dict[str, Any]:
    p0: List[str] = []
    p1: List[str] = []
    fixes: List[str] = []
    text = path.read_text(encoding="utf-8", errors="ignore")
    lower = text.lower()
    is_chapters = "chapter" in path.name.lower()
    is_ig = "ig" in path.name.lower() or "instagram" in lower
    score = 100
    for pat in BANNED_MONETIZATION_PHRASES:
        if re.search(pat, lower):
            p0.append(f"Monetization leak: matches '{pat}'"); score -= 35
    if is_ig and not is_chapters:
        ig_block = text
        if "instagram" in lower and "youtube" in lower:
            parts = re.split(r"(?i)={3,}|-{3,}|instagram", text)
            ig_block = " ".join(p for p in parts if "youtube" not in p.lower()[:120])
        for pat in BANNED_IG_PHRASES:
            if re.search(pat, ig_block.lower()):
                p0.append(f"Banned YT/stale phrase in IG caption: '{pat}'"); score -= 30
        if not any(re.search(rf"\b{kw}\b", text) for kw in MANYCHAT_KEYWORDS):
            p1.append("No ManyChat keyword CTA found"); score -= 10
    if "tag " in lower and "/60" in lower:
        p0.append("Stale 'Tag X/60' found in caption"); score -= 30
    if not is_chapters and "leselaut.com" not in lower:
        p1.append("No leselaut.com link found"); score -= 10
    status = "HOLD" if p0 else ("POLISH" if p1 else "SHIP")
    return {"file": str(path), "name": path.name, "type": "chapters" if is_chapters else "caption",
            "status": status, "score": max(0, score), "p0": p0, "p1": p1, "fixes": fixes}


def collect_files(target: Path) -> List[Path]:
    if target.is_file():
        return [target]
    files = []
    for p in sorted(target.iterdir()):
        if p.name.startswith(".") or p.name in {"DAY_SCHEDULE.txt", "QA_GATE_REPORT.json", "QA_GATE_REPORT.md"}:
            continue
        if p.is_file() and p.suffix.lower() in (VIDEO_EXTS | IMAGE_EXTS | TEXT_EXTS):
            files.append(p)
    return files


def promote_package(dest: Path, sources: Dict[str, Tuple[Path, str]],
                    report_name: str, report: str) -> None:
    dest.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".qa-stage-", dir=dest) as stage:
        staging = Path(stage)
        for name, (source, digest) in sources.items():
            copied = staging / name
            shutil.copy2(source, copied)
            if sha256_file(copied) != digest:
                raise ValueError(f"Staged digest mismatch for {name}")
        (staging / report_name).write_text(report, encoding="utf-8")

        names = [*sources, report_name]
        backups = Path(tempfile.mkdtemp(prefix=".backup-", dir=staging))
        for name in names:
            final = dest / name
            if final.is_symlink() or (final.exists() and not final.is_file()):
                raise ValueError(f"Invalid existing promotion destination: {final}")
            if final.exists():
                os.link(final, backups / name)
        replaced = []
        try:
            for name in names:
                os.replace(staging / name, dest / name)
                replaced.append(name)
        except BaseException:
            for name in reversed(replaced):
                backup = backups / name
                if backup.exists():
                    os.replace(backup, dest / name)
                else:
                    (dest / name).unlink()
            raise


def main() -> None:
    parser = argparse.ArgumentParser(description="LeseLaut 100-Point Pre-Publish QA & Hard Promotion Gate (v2.2)")
    parser.add_argument("--target", required=True, help="File or directory to audit")
    parser.add_argument("--type", dest="forced_type", default=None, help="Force asset type")
    parser.add_argument("--frames-dir", default=None, help="Directory to extract inspection frames")
    parser.add_argument("--safe-zone-overlay", action="store_true", help="Generate safe-zone overlay PNGs")
    parser.add_argument("--skip-audio", action="store_true", help="Skip LUFS/silence/F0 scan")
    parser.add_argument("--min-score", type=int, default=MIN_SHIP_SCORE, help="Minimum score (85–100) to SHIP")
    parser.add_argument("--promote", default=None, help="Hard Gate: copy ONLY SHIP assets (>=min-score & 0 P0s) into this ready-to-post folder")
    parser.add_argument("--json-out", default=None, help="Write JSON report to this path")
    parser.add_argument("--dry-voice", default=None,
                        help="Also audit this pre-mix dry voice stem (wav/mp3/...) with the full-track fluency scan; "
                             "--target must then contain exactly one video")
    parser.add_argument("--input-sha256", help="SHA-256 of the production input")
    parser.add_argument("--report-name", default="QA_GATE_REPORT.json", help="Promoted report basename")
    parser.add_argument("--companion-file", action="append", default=[], type=Path,
                        help="Include a companion file in the promotion transaction (repeatable)")
    parser.add_argument("--allow-experimental-90-10", action="store_true")
    args = parser.parse_args()
    if not MIN_SHIP_SCORE <= args.min_score <= 100:
        parser.error("--min-score must be between 85 and 100")
    if args.skip_audio and args.promote:
        parser.error("--skip-audio cannot be used with --promote")
    if args.input_sha256 is not None and not re.fullmatch(r"[0-9a-f]{64}", args.input_sha256):
        parser.error("--input-sha256 must be a lowercase SHA-256 digest")
    if args.companion_file and not args.promote:
        parser.error("--companion-file requires --promote")

    dest = Path(args.promote).resolve() if args.promote else None
    report_name = args.report_name
    if dest is not None:
        if not report_name or report_name in {".", ".."} or Path(report_name).name != report_name:
            parser.error("--report-name must be a filename")
        for output in (args.json_out, args.frames_dir):
            if output and Path(output).resolve().is_relative_to(dest):
                parser.error("Diagnostic outputs must be outside the promotion directory")

    target = Path(args.target).resolve()
    if not target.exists():
        print(f"ERROR: Target not found: {target}", file=sys.stderr)
        sys.exit(2)

    frames_dir = Path(args.frames_dir) if args.frames_dir else None
    files = collect_files(target)
    if not files:
        print(f"ERROR: No auditable media/caption files found under: {target}", file=sys.stderr)
        sys.exit(2)

    companions = args.companion_file
    if dest is not None:
        names = [path.name for path in [*files, *companions]] + [report_name]
        if len({name.casefold() for name in names}) != len(names):
            parser.error("Duplicate destination basenames")
        if any(not path.is_file() for path in companions):
            parser.error("Every companion file must exist before promotion")
    if args.json_out and any(Path(args.json_out).resolve() == path.resolve() for path in [*files, *companions]):
        parser.error("--json-out must be separate from media and companion files")
    companion_sources = {path.name: (path, sha256_file(path)) for path in companions}

    dry_voice: Optional[Dict[str, Any]] = None
    if args.dry_voice and not args.skip_audio:
        dv_path = Path(args.dry_voice).resolve()
        videos = [f for f in files if f.suffix.lower() in VIDEO_EXTS]
        if len(videos) != 1:
            print(f"ERROR: --dry-voice needs exactly one video in --target (found {len(videos)})", file=sys.stderr)
            sys.exit(2)
        if not dv_path.is_file():
            print(f"ERROR: --dry-voice file not found: {dv_path}", file=sys.stderr)
            sys.exit(2)
        dres, derr = run_fluency(dv_path)
        dry_voice = {"path": str(dv_path), "metrics": fluency_metrics(dres) if dres else None, "error": derr}

    audited_at = datetime.datetime.now(datetime.timezone.utc).isoformat()
    results = []
    for f in files:
        ext = f.suffix.lower()
        digest = sha256_file(f)
        try:
            if ext in VIDEO_EXTS:
                res = audit_video(f, args.forced_type, frames_dir, args.safe_zone_overlay, args.skip_audio,
                                  args.min_score, dry_voice, args.allow_experimental_90_10)
            elif ext in IMAGE_EXTS:
                res = audit_image(f, args.forced_type, frames_dir, args.safe_zone_overlay)
            elif ext in TEXT_EXTS:
                res = audit_caption(f)
            else:
                continue
        except Exception as exc:
            res = {
                "file": str(f),
                "name": f.name,
                "type": args.forced_type or "unknown",
                "status": "HOLD",
                "score": 0,
                "p0": [f"Audit exception: {exc}"],
                "p1": [],
                "fixes": ["Investigate analyzer error and re-run audit_content.py"],
            }
        if sha256_file(f) != digest:
            res["p0"].append("Asset changed during audit")
        video = ext in VIDEO_EXTS
        if video and args.skip_audio and SKIP_AUDIO_BLOCKER not in res["p0"]:
            res["p0"].append(SKIP_AUDIO_BLOCKER)
        if res["p0"]:
            res["status"] = "HOLD"
        elif res["score"] < args.min_score and res["status"] == "SHIP":
            res["status"] = "POLISH"
        res.setdefault("checks", {
            "skip_audio": video and args.skip_audio,
            **dict.fromkeys(VERIFICATION_CHECKS, False),
            "chapters_verified": False if res["type"] in {"course", "podcast"} else None,
            "language_share_verified": False if res["type"] == "podcast" else None,
        })
        if not video and ext in IMAGE_EXTS:
            res["checks"]["visual_verified"] = "resolution" in res and not res["p0"]
        res["eligible_for_promotion"] = res["status"] == "SHIP" and not res["p0"]
        res["sha256"] = digest
        res["audited_at"] = audited_at
        res["gate_version"] = CURRENT_GATE_VERSION
        res["min_score_applied"] = args.min_score
        if args.input_sha256 is not None:
            res["input_sha256"] = args.input_sha256
        results.append(res)

    print(f"\n=== LeseLaut 100-Point Pre-Publish Gate: {target.name} ({len(results)} assets | Threshold >= {args.min_score}) ===\n")
    print(f"{'STATUS':<7} {'SCORE':<7} {'TYPE':<14} {'RES/INFO':<11} {'DUR/SZ':<9} {'AUDIO / F0':<32} {'FILE'}")
    print("-" * 120)
    for r in results:
        info = r.get("resolution", "-")
        dur = f"{r['duration_s']}s" if "duration_s" in r else (f"{r['size_kb']}KB" if "size_kb" in r else "-")
        aud = r.get("audio", {})
        if aud:
            lufs = f"{aud['lufs']:.1f}LUFS" if aud.get("lufs") is not None else "?"
            sr = f"{aud.get('sample_rate', 0)//1000}k/{aud.get('channels', '?')}ch"
            f0s = f"F0:{aud['median_f0_hz']:.0f}Hz" if aud.get("median_f0_hz") else ""
            aud_str = f"{sr} {lufs} {f0s}".strip()
        else:
            aud_str = "-"
        print(f"{r['status']:<7} {r['score']:>3}/100 {r['type']:<14} {info:<11} {dur:<9} {aud_str:<32} {r['name']}")
        if "pillars" in r:
            p = r["pillars"]
            print(f"        Pillars: Vid {p['video_quality']} | Hook {p['hook_0_3s']} | Pace {p['retention_pacing']} | Voice {p['voice_clarity']} | Music {p['music_audio']} | Len {p['length']} | Pack {p['packaging']} | Viral {p['viral_ready']}")
        if aud and "micro_dropouts_per_min" in aud:
            print(f"        Speech (full {aud.get('fluency_scanned_s')}s): dropouts {aud['micro_dropouts_per_min']}/min | "
                  f"hard cuts {aud['hard_cuts_per_min']}/min | clicks {aud['clicks_pops_per_min']}/min | "
                  f"clipping bursts {aud['clipping_bursts']}")
        for clip in r.get("audio_clips", []):
            print(f"        [LISTEN]    {clip}")
        for issue in r.get("p0", []):
            print(f"        [P0 BLOCK]  {issue}")
        for issue in r.get("p1", []):
            print(f"        [P1 POLISH] {issue}")
        for fix in r.get("fixes", []):
            print(f"        [FIX]       {fix}")

    holds = [r for r in results if r["status"] == "HOLD"]
    polishes = [r for r in results if r["status"] == "POLISH"]
    ships = [r for r in results if r["status"] == "SHIP"]
    print(f"\nSummary: {len(ships)} SHIP | {len(polishes)} POLISH | {len(holds)} HOLD\n")

    report = json.dumps(results, indent=2)
    if args.json_out:
        out_path = Path(args.json_out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(report, encoding="utf-8")
        print(f"JSON report written to: {args.json_out}")

    if dest is not None:
        blocked = [r["name"] for r in results
                   if r["status"] != "SHIP" or r["eligible_for_promotion"] is not True or r["p0"]]
        if blocked:
            print(f"Promotion blocked: {', '.join(blocked)}")
            sys.exit(2)
        sources = {r["name"]: (Path(r["file"]), r["sha256"]) for r in results}
        sources.update(companion_sources)
        try:
            promote_package(dest, sources, report_name, report)
        except (OSError, ValueError) as exc:
            print(f"Promotion failed: {exc}", file=sys.stderr)
            sys.exit(2)
        print(f"Promoted {len(sources)} files to {dest}")

    if holds or polishes:
        sys.exit(2)


if __name__ == "__main__":
    main()
