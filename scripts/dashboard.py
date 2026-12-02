"""Ringkasan data riset dan tanggal pembaruan dari main."""
from collections import Counter
from datetime import datetime, timedelta, timezone
from html import escape
import json
import os
import subprocess

from site_paths import RESEARCH, ROOT, read_ifp_library

MONTHS = ("Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus",
          "September", "Oktober", "November", "Desember")
WIB = timezone(timedelta(hours=7))


def main_update():
    # A production build uses the event's checkout even if main advances during the run.
    revisions = ("HEAD",) if os.environ.get("GITHUB_REF") == "refs/heads/main" else (
        "refs/remotes/origin/main", "refs/heads/main",
    )
    for revision in revisions:
        try:
            commit = subprocess.run(
                ["git", "show", "-s", "--format=%cI", revision, "--"],
                cwd=ROOT, capture_output=True, encoding="utf-8",
            )
        except FileNotFoundError:
            break
        if commit.returncode == 0:
            updated = datetime.fromisoformat(commit.stdout.strip()).astimezone(WIB)
            day = f"{updated.day} {MONTHS[updated.month - 1]} {updated.year}"
            return (f'<span class="dashboard-update">Terakhir diperbarui '
                    f'<time datetime="{updated.isoformat()}">{day}, {updated:%H.%M} WIB</time></span>')
    return ""


def display_count(count):
    return f"{count:,}".replace(",", ".")


def bar_chart(title, counts, unit, address, link_label):
    total = sum(counts.values())
    if not total:
        return ""
    rows = "".join(
        f'<li><span>{escape(label)}</span>'
        f'<meter min="0" max="{total}" value="{count}" aria-hidden="true"></meter>'
        f'<strong>{display_count(count)}</strong></li>'
        for label, count in counts.items()
    )
    return (
        f'<figure class="dashboard-chart"><figcaption><strong>{title}</strong>'
        f'<span>{display_count(total)} {unit}</span></figcaption>'
        f'<ul>{rows}</ul><a href="{escape(address)}">{link_label}</a></figure>'
    )


def render_dashboard(pages):
    ifp = Counter(row["bentuk"] for row in read_ifp_library()["rujukan"])
    kosp_page = pages["kosp-terapan-indonesia-2026"]
    cases = json.loads((RESEARCH / kosp_page["data_kasus"]).read_text(encoding="utf-8"))
    kosp = Counter(case["jenjang"] for case in cases)
    charts = (
        bar_chart("Rujukan IFP menurut format", dict(ifp.most_common()), "rujukan unik", pages["rincian-permainan"]["alamat"],
                  "Buka pustaka IFP"),
        bar_chart("Contoh KOSP menurut jenjang", dict(kosp.most_common()), "praktik terdokumentasi",
                  kosp_page["alamat"], "Buka daftar praktik KOSP"),
    )
    if not any(charts):
        return ""
    return ('<section class="dashboard-overview" id="cakupan-riset" aria-labelledby="judul-cakupan-riset">'
            '<h2 id="judul-cakupan-riset">Cakupan riset</h2>'
            f'<div class="dashboard-charts">{"".join(charts)}</div></section>')
