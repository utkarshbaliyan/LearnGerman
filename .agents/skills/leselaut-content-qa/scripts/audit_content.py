#!/usr/bin/env python3
"""
LeseLaut Pre-Publish Content QA & Technical Auditor
Checks video/audio specs, LUFS loudness, true peak, dead-air silence,
safe-zone frame overlays, thumbnail size/timestamp overlap, and caption hygiene.
Uses only Python stdlib + ffmpeg/ffprobe (no external Python packages required).
"""

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

VIDEO_EXTS = {".mp4", ".mov", ".mkv", ".webm"}
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}
TEXT_EXTS = {".txt", ".md"}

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


def run_cmd(cmd: List[str]) -> Tuple[int, str, str]:
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    return proc.returncode, proc.stdout, proc.stderr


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


def analyze_audio(path: Path) -> Dict[str, Any]:
    """Run loudnorm measurement + silencedetect in a single ffmpeg pass where possible."""
    metrics: Dict[str, Any] = {}

    # 1. EBU R128 loudness (loudnorm print_format=json)
    rc, _, err = run_cmd([
        "ffmpeg", "-hide_banner", "-nostats", "-i", str(path),
        "-af", "loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json",
        "-f", "null", "-"
    ])
    json_match = re.search(r"\{\s*\"input_i\"[\s\S]*?\}", err)
    if json_match:
        try:
            ln = json.loads(json_match.group(0))
            metrics["lufs"] = float(ln["input_i"]) if ln.get("input_i") not in (None, "-inf") else None
            metrics["true_peak_db"] = float(ln["input_tp"]) if ln.get("input_tp") not in (None, "-inf") else None
            metrics["lra"] = float(ln["input_lra"]) if ln.get("input_lra") not in (None, "-inf") else None
        except (ValueError, KeyError, json.JSONDecodeError):
            pass

    # 2. Silence / dead-air detection
    rc2, _, err2 = run_cmd([
        "ffmpeg", "-hide_banner", "-nostats", "-i", str(path),
        "-af", "silencedetect=noise=-35dB:d=0.4",
        "-f", "null", "-"
    ])
    starts = [float(x) for x in re.findall(r"silence_start:\s*([0-9.]+)", err2)]
    ends_durs = [(float(e), float(d)) for e, d in re.findall(r"silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)", err2)]

    opening_silence = 0.0
    if starts and starts[0] < 0.15 and ends_durs:
        opening_silence = ends_durs[0][1]

    max_mid_silence = 0.0
    for idx, (end_t, dur) in enumerate(ends_durs):
        if idx == 0 and starts and starts[0] < 0.15:
            continue
        if dur > max_mid_silence:
            max_mid_silence = dur

    metrics["opening_silence_s"] = round(opening_silence, 2)
    metrics["max_mid_silence_s"] = round(max_mid_silence, 2)
    metrics["silence_count"] = len(ends_durs)
    return metrics


def extract_frames(path: Path, asset_type: str, duration: float, frames_dir: Path, safe_zone_overlay: bool) -> List[str]:
    frames_dir.mkdir(parents=True, exist_ok=True)
    stem = re.sub(r"[^A-Za-z0-9._-]+", "_", path.stem)
    saved: List[str] = []

    if path.suffix.lower() in IMAGE_EXTS:
        if safe_zone_overlay and asset_type == "thumbnail":
            out = frames_dir / f"{stem}_safezone.png"
            # YouTube bottom-right timestamp box on 1280x720
            vf = "scale=1280:720,drawbox=x=1040:y=610:w=240:h=110:color=red@0.45:t=fill"
            run_cmd(["ffmpeg", "-y", "-v", "error", "-i", str(path), "-vf", vf, str(out)])
            if out.exists():
                saved.append(str(out))
        return saved

    timestamps = [
        ("00_hook_0.2s", min(0.2, max(0.0, duration - 0.1))),
        ("01_hold_2.5s", min(2.5, max(0.0, duration - 0.1))),
        ("02_mid_50pct", max(0.0, duration * 0.5)),
        ("03_end_92pct", max(0.0, duration * 0.92)),
    ]

    is_vertical = asset_type in {"yt-short", "ig-reel-tier1", "ig-reel-tier2"}
    for label, ts in timestamps:
        raw_out = frames_dir / f"{stem}_{label}.png"
        run_cmd([
            "ffmpeg", "-y", "-v", "error", "-ss", f"{ts:.2f}",
            "-i", str(path), "-frames:v", "1", str(raw_out)
        ])
        if raw_out.exists():
            saved.append(str(raw_out))
            if safe_zone_overlay and is_vertical:
                sz_out = frames_dir / f"{stem}_{label}_safezone.png"
                # Red translucent dead zones for IG/YT vertical (1080x1920)
                vf = (
                    "drawbox=x=0:y=0:w=iw:h=90:color=red@0.35:t=fill,"
                    "drawbox=x=0:y=1480:w=iw:h=440:color=red@0.35:t=fill,"
                    "drawbox=x=930:y=90:w=150:h=1390:color=red@0.35:t=fill"
                )
                run_cmd(["ffmpeg", "-y", "-v", "error", "-i", str(raw_out), "-vf", vf, str(sz_out)])
                if sz_out.exists():
                    saved.append(str(sz_out))
    return saved


def audit_video(path: Path, forced_type: Optional[str], frames_dir: Optional[Path], safe_zone_overlay: bool, skip_audio: bool) -> Dict[str, Any]:
    probe = ffprobe_json(path)
    p0: List[str] = []
    p1: List[str] = []

    if "error" in probe:
        return {"file": str(path), "type": "video", "status": "HOLD", "p0": [f"ffprobe error: {probe['error']}"], "p1": []}

    vstream = next((s for s in probe.get("streams", []) if s.get("codec_type") == "video"), None)
    astream = next((s for s in probe.get("streams", []) if s.get("codec_type") == "audio"), None)
    fmt = probe.get("format", {})

    if not vstream:
        p0.append("No video stream found")
        return {"file": str(path), "type": "video", "status": "HOLD", "p0": p0, "p1": p1}

    width = int(vstream.get("width", 0))
    height = int(vstream.get("height", 0))
    pix_fmt = vstream.get("pix_fmt", "")
    duration = float(fmt.get("duration", 0.0) or 0.0)
    fps_str = vstream.get("avg_frame_rate", "0/1")
    try:
        num, den = fps_str.split("/")
        fps = round(float(num) / float(den), 2) if float(den) else 0.0
    except Exception:
        fps = 0.0

    asset_type = forced_type or detect_asset_type(path, width, height, duration)

    # Resolution & pixel format checks
    if asset_type in {"yt-short", "ig-reel-tier1", "ig-reel-tier2"}:
        if (width, height) != (1080, 1920):
            p0.append(f"Expected 1080x1920 vertical, got {width}x{height}")
    else:
        if (width, height) != (1920, 1080):
            p1.append(f"Expected 1920x1080 landscape, got {width}x{height}")

    if pix_fmt != "yuv420p":
        p1.append(f"Pixel format is {pix_fmt} (recommend yuv420p for max compatibility)")
    if fps < 23.9:
        p1.append(f"Low frame rate: {fps} fps (recommend >= 24 fps)")

    # Duration checks
    if asset_type == "yt-short":
        if duration > 60:
            p0.append(f"YT Short too long: {duration:.1f}s (target 15–45s, hard max 60s)")
        elif duration > 45:
            p1.append(f"YT Short exceeds 45s sweet spot: {duration:.1f}s (target 20–45s)")
        elif duration < 10:
            p1.append(f"YT Short very short: {duration:.1f}s")
    elif asset_type == "ig-reel-tier1":
        if duration > 28:
            p1.append(f"IG Tier-1 AI Reel long: {duration:.1f}s (target 12–22s)")
    elif asset_type == "ig-reel-tier2":
        if duration > 36:
            p1.append(f"IG Tier-2 Reel long: {duration:.1f}s (target 18–30s)")
    elif asset_type == "podcast":
        if duration < 600 or duration > 1200:
            p1.append(f"Podcast duration {duration/60:.1f}m outside 12–18m sweet spot")

    # Audio stream & loudness checks
    audio_metrics: Dict[str, Any] = {}
    if not astream:
        p0.append("No audio stream found")
    else:
        sr = int(astream.get("sample_rate", 0) or 0)
        audio_metrics["sample_rate"] = sr
        if sr != 48000:
            p1.append(f"Audio sample rate is {sr} Hz (standardize to 48000 Hz)")

        if not skip_audio:
            audio_metrics.update(analyze_audio(path))
            lufs = audio_metrics.get("lufs")
            tp = audio_metrics.get("true_peak_db")
            open_sil = audio_metrics.get("opening_silence_s", 0.0)
            mid_sil = audio_metrics.get("max_mid_silence_s", 0.0)

            if lufs is not None:
                if lufs < -18.0 or lufs > -10.5:
                    p0.append(f"Loudness {lufs:.1f} LUFS out of safe range (target -14.0 ± 1.5 LUFS)")
                elif lufs < -15.5 or lufs > -12.5:
                    p1.append(f"Loudness {lufs:.1f} LUFS slightly off target (-14.0 ± 1.5 LUFS)")
            if tp is not None:
                if tp > -0.3:
                    p0.append(f"Audio clipping risk: True Peak {tp:.2f} dBTP (must be <= -1.0 dBTP)")
                elif tp > -1.0:
                    p1.append(f"True Peak {tp:.2f} dBTP slightly above -1.0 dBTP")

            if asset_type in {"yt-short", "ig-reel-tier1", "ig-reel-tier2"}:
                if open_sil > 1.0:
                    p0.append(f"Slow hook: {open_sil:.2f}s silence at 0.0s (must start on audio immediately)")
                elif open_sil > 0.5:
                    p1.append(f"Opening silence {open_sil:.2f}s at 0.0s (trim to <= 0.3s)")
                if mid_sil > 2.5:
                    p1.append(f"Mid-video dead air: {mid_sil:.2f}s silence detected")
            else:
                if open_sil > 1.5:
                    p1.append(f"Opening silence {open_sil:.2f}s at 0.0s")
                if mid_sil > 4.5:
                    p1.append(f"Long dead air in video: {mid_sil:.2f}s")

    extracted = []
    if frames_dir:
        extracted = extract_frames(path, asset_type, duration, frames_dir, safe_zone_overlay)

    status = "HOLD" if p0 else ("POLISH" if p1 else "SHIP")
    return {
        "file": str(path),
        "name": path.name,
        "type": asset_type,
        "status": status,
        "resolution": f"{width}x{height}",
        "fps": fps,
        "duration_s": round(duration, 1),
        "audio": audio_metrics,
        "p0": p0,
        "p1": p1,
        "frames": extracted,
    }


def audit_image(path: Path, forced_type: Optional[str], frames_dir: Optional[Path], safe_zone_overlay: bool) -> Dict[str, Any]:
    probe = ffprobe_json(path)
    p0: List[str] = []
    p1: List[str] = []
    size_kb = round(path.stat().st_size / 1024, 1)

    vstream = next((s for s in probe.get("streams", []) if s.get("codec_type") == "video"), None)
    width = int(vstream.get("width", 0)) if vstream else 0
    height = int(vstream.get("height", 0)) if vstream else 0
    asset_type = forced_type or detect_asset_type(path, width, height, None)

    if asset_type == "thumbnail":
        if (width, height) != (1280, 720):
            p1.append(f"Thumbnail is {width}x{height} (YouTube optimal is 1280x720)")
        if size_kb > 2048:
            p0.append(f"Thumbnail exceeds YouTube 2 MB limit ({size_kb:.0f} KB)")
    elif asset_type == "carousel":
        if (width, height) not in {(1080, 1350), (1080, 1080)}:
            p1.append(f"Carousel slide is {width}x{height} (IG optimal is 1080x1350 or 1080x1080)")
    elif asset_type == "story":
        if (width, height) != (1080, 1920):
            p1.append(f"Story is {width}x{height} (IG optimal is 1080x1920)")

    extracted = []
    if frames_dir and asset_type == "thumbnail":
        extracted = extract_frames(path, asset_type, 0.0, frames_dir, safe_zone_overlay)

    status = "HOLD" if p0 else ("POLISH" if p1 else "SHIP")
    return {
        "file": str(path),
        "name": path.name,
        "type": asset_type,
        "status": status,
        "resolution": f"{width}x{height}",
        "size_kb": size_kb,
        "p0": p0,
        "p1": p1,
        "frames": extracted,
    }


def audit_caption(path: Path) -> Dict[str, Any]:
    p0: List[str] = []
    p1: List[str] = []
    text = path.read_text(encoding="utf-8", errors="ignore")
    lower = text.lower()
    is_chapters = "chapter" in path.name.lower()
    is_ig = "ig" in path.name.lower() or "instagram" in lower

    for pat in BANNED_MONETIZATION_PHRASES:
        if re.search(pat, lower):
            p0.append(f"Monetization leak in caption: matches '{pat}'")

    if is_ig and not is_chapters:
        # Check IG sections specifically if combined file
        ig_block = text
        if "instagram" in lower and "youtube" in lower:
            # Split loosely so YT caption doesn't trigger IG check
            parts = re.split(r"(?i)={3,}|-{3,}|instagram", text)
            ig_block = " ".join(p for p in parts if "youtube" not in p.lower()[:120])
        for pat in BANNED_IG_PHRASES:
            if re.search(pat, ig_block.lower()):
                p0.append(f"Banned YT/stale phrase in IG caption: matches '{pat}'")
        if not any(re.search(rf"\b{kw}\b", text) for kw in MANYCHAT_KEYWORDS):
            p1.append("No ManyChat keyword CTA found (A1/CASH/RENT/TAX/SURVIVE/WORDS/ROAST/PDF/QUIZ)")

    if "tag " in lower and "/60" in lower:
        p0.append("Stale 'Tag X/60' reference found in caption")

    if not is_chapters and "leselaut.com" not in lower:
        p1.append("No leselaut.com link or mention found")

    status = "HOLD" if p0 else ("POLISH" if p1 else "SHIP")
    return {
        "file": str(path),
        "name": path.name,
        "type": "chapters" if is_chapters else "caption",
        "status": status,
        "p0": p0,
        "p1": p1,
    }


def collect_files(target: Path) -> List[Path]:
    if target.is_file():
        return [target]
    files = []
    for p in sorted(target.iterdir()):
        if p.name.startswith("."):
            continue
        if p.is_file() and p.suffix.lower() in (VIDEO_EXTS | IMAGE_EXTS | TEXT_EXTS):
            if p.name == "DAY_SCHEDULE.txt":
                continue
            files.append(p)
    return files


def main() -> None:
    parser = argparse.ArgumentParser(description="LeseLaut Pre-Publish Content QA Auditor")
    parser.add_argument("--target", required=True, help="File or directory to audit")
    parser.add_argument("--type", dest="forced_type", default=None, help="Force asset type")
    parser.add_argument("--frames-dir", default=None, help="Directory to extract inspection frames")
    parser.add_argument("--safe-zone-overlay", action="store_true", help="Also generate safe-zone overlay PNGs")
    parser.add_argument("--skip-audio", action="store_true", help="Skip LUFS/silence ffmpeg scan for fast probe")
    parser.add_argument("--json-out", default=None, help="Write JSON report to this path")
    args = parser.parse_args()

    target = Path(args.target).resolve()
    if not target.exists():
        print(f"ERROR: Target not found: {target}", file=sys.stderr)
        sys.exit(2)

    frames_dir = Path(args.frames_dir) if args.frames_dir else None
    files = collect_files(target)
    results = []

    for f in files:
        ext = f.suffix.lower()
        if ext in VIDEO_EXTS:
            results.append(audit_video(f, args.forced_type, frames_dir, args.safe_zone_overlay, args.skip_audio))
        elif ext in IMAGE_EXTS:
            results.append(audit_image(f, args.forced_type, frames_dir, args.safe_zone_overlay))
        elif ext in TEXT_EXTS:
            results.append(audit_caption(f))

    # Print readable summary
    print(f"\n=== LeseLaut Content QA Audit: {target.name} ({len(results)} assets) ===\n")
    print(f"{'STATUS':<8} {'TYPE':<15} {'RES/INFO':<14} {'DUR/SIZE':<10} {'AUDIO':<24} {'FILE'}")
    print("-" * 105)
    for r in results:
        info = r.get("resolution", "-")
        dur = f"{r['duration_s']}s" if "duration_s" in r else (f"{r['size_kb']}KB" if "size_kb" in r else "-")
        aud = r.get("audio", {})
        if aud:
            lufs = f"{aud['lufs']:.1f}LUFS" if aud.get("lufs") is not None else "?"
            sr = f"{aud.get('sample_rate', 0)//1000}k" if aud.get("sample_rate") else "?"
            os_s = f"sil:{aud.get('opening_silence_s', 0)}s"
            aud_str = f"{sr} {lufs} {os_s}"
        else:
            aud_str = "-"
        print(f"{r['status']:<8} {r['type']:<15} {info:<14} {dur:<10} {aud_str:<24} {r['name']}")
        for issue in r.get("p0", []):
            print(f"   [P0 HOLD]   {issue}")
        for issue in r.get("p1", []):
            print(f"   [P1 POLISH] {issue}")

    holds = sum(1 for r in results if r["status"] == "HOLD")
    polishes = sum(1 for r in results if r["status"] == "POLISH")
    ships = sum(1 for r in results if r["status"] == "SHIP")
    print(f"\nSummary: {ships} SHIP | {polishes} POLISH | {holds} HOLD\n")

    if args.json_out:
        Path(args.json_out).write_text(json.dumps(results, indent=2), encoding="utf-8")
        print(f"JSON report written to: {args.json_out}")


if __name__ == "__main__":
    main()
