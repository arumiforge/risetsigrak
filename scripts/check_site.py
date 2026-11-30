"""Periksa kelengkapan keluaran dan tujuan semua tautan internal."""
from collections import Counter
import json
from pathlib import PurePosixPath
from posixpath import normpath
from urllib.parse import unquote, urlsplit

from bs4 import BeautifulSoup
from site_paths import ACCOUNT_SCRIPT, ICON_LICENSE, IFP_SEARCH, OUTPUT, SEARCH, STATIC, ifp_detail_name, read_ifp_library, read_manifest

ASSET_TYPES = {".avif", ".css", ".gif", ".ico", ".jpeg", ".jpg", ".js", ".png", ".svg", ".webp", ".woff2"}
LICENSES = {"assets/situntas/lisensi-lucide.txt", ICON_LICENSE}


def references(document):
    for node in document.find_all(href=True):
        yield node["href"], node.name == "a"
    for node in document.find_all(src=True):
        yield node["src"], False


def check(root=OUTPUT):
    errors = []
    pages = read_manifest()["halaman"]
    chapters = {page["alamat"] for page in pages}
    catalog = read_ifp_library()
    details = {ifp_detail_name(row["konsep"]) for row in catalog["rujukan"]}
    pages_html = chapters | details
    expected = pages_html | {SEARCH, IFP_SEARCH, ICON_LICENSE, ACCOUNT_SCRIPT}
    expected.update(path.relative_to(STATIC).as_posix() for path in STATIC.rglob("*") if path.is_file())
    actual = {path.relative_to(root).as_posix() for path in root.rglob("*") if path.is_file()}
    for name in sorted(expected - actual):
        errors.append(f"Berkas hasil build hilang: {name}")
    for name in sorted(actual - expected):
        errors.append(f"Berkas hasil build di luar manifest: {name}")
    for name in sorted(actual - pages_html - LICENSES - {"404.html"}):
        path = PurePosixPath(name)
        if not name.startswith("assets/") or path.suffix not in ASSET_TYPES:
            errors.append(f"Berkas sumber atau aset tak didukung: {name}")
    documents = {}
    ids = {}
    for name in sorted(actual.intersection(pages_html | {"404.html"})):
        doc = BeautifulSoup((root / name).read_text(encoding="utf-8"), "html.parser")
        documents[name] = doc
        values = Counter(node["id"] for node in doc.find_all(id=True))
        ids[name] = set(values)
        for value, count in values.items():
            if count > 1:
                errors.append(f"{name}: id ganda #{value}")
        if len(doc.find_all("h1")) != 1 or len(doc.find_all("main")) != 1:
            errors.append(f"{name}: perlu satu h1 dan satu bagian utama")
        if name in pages_html and (not doc.select_one(".reading-body article") or not doc.select_one(".ui-icon")):
            errors.append(f"{name}: isi bab atau ikon navigasi hilang")

    def inspect(origin, value, check_anchor):
        address = urlsplit(value)
        path = unquote(address.path)
        if PurePosixPath(path).suffix.lower() in {".md", ".markdown"}:
            errors.append(f"{origin}: tautan Markdown {value}")
        if address.scheme or address.netloc:
            return
        target = origin if not path else normpath(path.lstrip("/")) if path != "/" else "index.html"
        if target not in actual:
            errors.append(f"{origin}: berkas tujuan hilang {value}")
        fragment = unquote(address.fragment)
        if check_anchor and fragment and target in ids and fragment not in ids[target]:
            errors.append(f"{origin}: jangkar tujuan hilang {value}")

    checked = 0
    for origin, doc in documents.items():
        for value, anchor in references(doc):
            inspect(origin, value, anchor)
            checked += 1

    index = root / SEARCH
    indexed = 0
    if index.is_file():
        raw = index.read_text(encoding="utf-8").removeprefix("window.SIGRAK_SEARCH = ").strip().removesuffix(";")
        entries = json.loads(raw)
        indexed = len(entries)
        for entry in entries:
            inspect("index.html", entry["href"], True)
    ifp_search = root / IFP_SEARCH
    if ifp_search.is_file():
        raw = ifp_search.read_text(encoding="utf-8").removeprefix("window.SIGRAK_IFP = ").strip().removesuffix(";")
        if set(json.loads(raw)) != {record["id"] for record in catalog["rujukan"]}:
            errors.append("Indeks filter IFP tidak mencakup semua rujukan.")
    if errors:
        raise ValueError("\n".join(dict.fromkeys(errors)))
    return f"{len(chapters)} halaman, {len(details)} rincian IFP, {checked} referensi HTML, {indexed} hasil pencarian diperiksa."


if __name__ == "__main__":
    print(check())
