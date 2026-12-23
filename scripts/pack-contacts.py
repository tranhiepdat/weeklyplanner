"""Rebuild the inline contact samples with Python, NumPy, SciPy and ffmpeg.

Run python3 scripts/pack-contacts.py /path/to/unpacked-packs from the repo root.
This is an authoring step only. The app includes the finished bank.

Kenney, CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/)
https://opengameart.org/content/interface-sounds
https://opengameart.org/content/50-rpg-sound-effects
https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips
https://github.com/Boyquotes/kenney-impact-sounds-for-godot
"""
from base64 import b64encode
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy import signal


# Source, start ms, output ms, speed %, low and high cutoffs (Hz).
cuts = {
    "trail": ("footstep_grass_001", 0, 97, 66, 210, 920),
    "tide": ("drop_004", 0, 84, 63, 120, 810),
    "lime": ("switch_005", 0, 46, 126, 120, 940),
    "haze": ("cloth_3", 54, 128, 90, 180, 690),
    "peach": ("pluck_001", 0, 66, 60, 110, 720),
    "aura": ("glass_003", 17, 100, 71, 190, 760),
    "radish": ("impact_wood_light_002", 0, 80, 123, 200, 840),
    "apple": ("scroll_001", 0, 82, 117, 120, 860),
    "meadow": ("footstep_snow_002", 0, 126, 105, 240, 995),
    "ribbon": ("card-slide-4", 94, 84, 71, 300, 930),
    "radar": ("minimize_003", 0, 112, 63, 115, 760),
    "flight": ("maximize_003", 145, 112, 63, 160, 850),
    "cozy": ("impact_plate_light_004", 0, 87, 80, 145, 890),
    "cutie": ("drop_002", 0, 71, 80, 210, 900),
    "light": ("impact_bell_heavy_000", 0, 132, 83, 140, 815),
    "nature": ("impact_wood_medium_001", 0, 100, 89, 104, 940),
}


def contact(file, offset, duration, speed, lo, hi):
    path = next(Path(sys.argv[1]).rglob(file + ".ogg"))
    pcm = subprocess.check_output([
        "ffmpeg", "-loglevel", "error", "-i", path, "-ac", "1",
        "-ar", "16000", "-f", "f32le", "-",
    ])
    x = np.frombuffer(pcm, "<f")[offset * 16:]
    x = signal.resample_poly(x, 25, speed)
    band = signal.butter(5, [lo, hi], fs=4000, btype="bandpass", output="sos")
    x = signal.sosfiltfilt(band, np.pad(x, 128))[128:128 + 4 * duration]
    # Remove leading silence and clicks at the cut. Trim the quiet part of the tail.
    t = np.arange(len(x)) / len(x)
    x *= np.minimum(t * 40, 1) * np.cos(t * np.pi / 2) ** 2
    x = np.rint(126 * x / np.abs(x).max()).astype("int8")
    return b64encode(x.tobytes().rstrip(b"\0")).decode()


if __name__ == "__main__":
    samples = {key: contact(*params) for key, params in cuts.items()}
    with Path("lib/contacts.js").open("w") as out:
        print("// Kenney, CC0. Generated with scripts/pack-contacts.py (mono, 4 kHz, signed 8-bit).", file=out)
        print("export const contacts = {", file=out)
        for key, sample in samples.items():
            print(f'  {key}: "{sample}",', file=out)
        print("};", file=out)
