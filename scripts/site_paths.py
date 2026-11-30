"""Lokasi sumber dan daftar berkas yang dihasilkan build."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "src" / "site"
RESEARCH = ROOT / "research"
STATIC = SITE / "static"
OUTPUT = ROOT / "browser"
ACCOUNT_SCRIPT = "assets/scripts/account.js"
SEARCH = "assets/scripts/search-index.js"
ICON_LICENSE = "assets/licenses/hugeicons.txt"


def read_manifest():
    return json.loads((SITE / "pages.json").read_text(encoding="utf-8"))
