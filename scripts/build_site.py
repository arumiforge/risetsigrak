"""Bangun panduan HTML dari sumber riset dan manifest halaman."""
from html import escape
import json
from pathlib import Path
from posixpath import dirname, join, normpath
import re
from shutil import copyfile, copytree
from string import Template
import subprocess
from tempfile import TemporaryDirectory
import unicodedata
from urllib.parse import unquote, urlsplit, urlunsplit

from bs4 import BeautifulSoup
import markdown

from check_site import check
from dashboard import main_update, render_dashboard
from ifp_library import render_library
from site_paths import ACCOUNT_SCRIPT, ICON_LICENSE, IFP_SEARCH, OUTPUT, RESEARCH, ROOT, SEARCH, SITE, STATIC, read_manifest

STYLES = ("tokens", "base", "shell", "reading", "features/fieldwork", "features/platforms",
          "features/curriculum", "features/ifp", "features/simulations", "features/print")
TOP_LEVEL = {"ringkasan": "home", "riwayat-riset": "history"}


def slug(title):
    ascii_title = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", ascii_title.lower()).strip("-") or "bagian"


def link(page):
    return f'<a href="{escape(page["alamat"])}">{escape(page["judul"])}</a>'


def convert_links(doc, source, by_source):
    for node in doc.find_all(lambda tag: tag.has_attr("href") or tag.has_attr("src")):
        attr = "href" if node.has_attr("href") else "src"
        address = urlsplit(node[attr])
        path = unquote(address.path)
        markdown_file = path.lower().endswith((".md", ".markdown"))
        if address.scheme or address.netloc:
            if markdown_file and node.name == "a":
                node.name = "cite"
                node.attrs = {}
            continue
        destination = normpath(join(dirname(source), path))
        if destination in by_source:
            node[attr] = urlunsplit(("", "", by_source[destination]["alamat"], address.query, address.fragment))
        elif markdown_file:
            raise ValueError(f"{source}: berkas belum terdaftar {path}")
        elif destination.startswith("../src/site/static/"):
            node[attr] = urlunsplit(("", "", destination.removeprefix("../src/site/static/"), address.query, address.fragment))


def index_sections(doc, page, search_index):
    toc = []
    section = None
    used = set()
    for element in doc.find_all(recursive=False):
        heading = element.name in ("h2", "h3")
        if section is None or heading:
            name = element.get_text(" ", strip=True) if heading else "Pengantar"
            anchor = slug(name)
            while anchor in used:
                anchor += "-2"
            used.add(anchor)
            element["id"] = anchor
            section = {"chapter": page["judul"], "title": name, "href": page["alamat"] + "#" + anchor, "body": ""}
            search_index.append(section)
            if heading:
                toc.append(f'<a href="#{anchor}">{escape(name)}</a>')
        if element.name == "details" and "ifp-concept" in element.get("class", []):
            continue
        if element.name == "details" and {"module-detail", "curriculum-case"}.intersection(element.get("class", [])):
            title = element.summary.get_text(" ", strip=True)
            search_index.append({"chapter": page["judul"], "title": title,
                                 "href": page["alamat"] + "#" + element["id"],
                                 "body": element.get_text(" ", strip=True)})
        elif page["jenis"] == "katalog" and element.name == "table":
            for row in element.select("tbody tr"):
                title = row.select_one("a").get_text(" ", strip=True)
                anchor = "game-" + slug(title)
                while anchor in used:
                    anchor += "-2"
                used.add(anchor)
                row["id"] = anchor
        else:
            section["body"] += " " + element.get_text(" ", strip=True)
    return toc


def wrap_tables(doc):
    for table in doc.find_all("table"):
        columns = table.select("thead th")
        label = "Tabel " + ", ".join(cell.get_text(" ", strip=True) for cell in columns)
        table.wrap(doc.new_tag("div", attrs={"class": "table-wrap", "tabindex": "0", "role": "region", "aria-label": label}))
        for cell in columns:
            cell["scope"] = "col"


def add_curriculum_cases(doc, filename):
    records = json.loads((RESEARCH / filename).read_text(encoding="utf-8"))
    provinces = {case["provinsi"] for case in records}
    counts = " · ".join(f'{sum(case["jenjang"] == level for case in records)} {level}' for level in ("SD", "MI", "SMP"))
    doc.find(id="cakupan-kosp").string = f"{len(records)} praktik di {len(provinces)} provinsi · {counts}"
    slot = doc.find(id="daftar-kasus-kosp")
    entries = []
    for record in sorted(records, key=lambda item: (item["provinsi"], item["sekolah"], item["id"])):
        item = {key: escape(value) for key, value in record.items()}
        entries.append(
            f'<details class="curriculum-case" id="kasus-kosp-{item["id"]}"'
            f' data-jenjang="{item["jenjang"]}" data-provinsi="{item["provinsi"]}"'
            f' data-tema="{item["tema"]}">'
            f'<summary><strong>{item["sekolah"]}</strong><small>'
            f'{item["jenjang"]} · {item["wilayah"]}, {item["provinsi"]} · {item["tema"]}</small></summary>'
            f'<p class="curriculum-date">{item["waktu"]}</p><p>{item["praktik"]}</p>'
            f'<p><strong>Bukti publik.</strong> {item["bukti"]}</p>'
            f'<p><strong>Opsi adaptasi.</strong> {item["adaptasi"]}</p>'
            f'<p><a href="{item["url"]}">{item["sumber"]}</a></p></details>'
        )
    cards = BeautifulSoup("".join(entries), "html.parser")
    slot.replace_with(*list(cards.contents))


def game_id(source):
    return urlsplit(source).path.rstrip("/").removeprefix("/game-")


def link_game_profiles(doc, by_id):
    profile_page = by_id["rincian-permainan"]["alamat"]
    for row in doc.select("tbody tr"):
        title = row.find("a")
        source = title["href"]
        row["data-sumber"] = urlsplit(source).hostname
        title["href"] = profile_page + "#profil-" + game_id(source)


def add_directories(doc, pages, topics):
    directory = doc.find(id="daftar-halaman")
    if directory:
        directory.contents.clear()
        options = "".join(f'<option value="{key}">{escape(label)}</option>' for key, label in topics.items())
        items = []
        for page in pages:
            if page.get("topik"):
                summary = escape(page.get("uraian", ""))
                items.append(f'<li data-group="{page["topik"]}">{link(page)}{summary}</li>')
        fragment = """<div class="filters"><label>Cari halaman <input type="search" id="filter-text" placeholder="Judul atau ringkasan"></label>
<label>Topik <select id="filter-group"><option value="">Semua topik</option>""" + options + """</select></label>
<span role="status" id="filter-status"></span></div><ul class="directory">""" + "".join(items) + "</ul>"
        directory.append(BeautifulSoup(fragment, "html.parser"))

    history = doc.find(id="daftar-tahap")
    if history:
        stages = sorted((page for page in pages if page.get("tahap")), key=lambda page: page["tahap"])
        items = "".join(f'<li value="{page["tahap"]}">{link(page)}. {escape(page.get("uraian", ""))}</li>' for page in stages)
        history.append(BeautifulSoup(f"<ol>{items}</ol>", "html.parser"))


def sidebar_for(current, by_id, pages, topics, icons):
    def entry(page, icon=""):
        active = ' aria-current="page"' if page is current else ""
        return (f'<a href="{escape(page["alamat"])}"{active} data-slot="sidebar-menu-button">'
                f'{icon}<span>{escape(page["judul"])}</span></a>')

    groups = []
    for topic_id, label in topics.items():
        entries = [page for page in pages if page.get("topik") == topic_id]
        if not entries:
            continue
        opened = " open" if current in entries else ""
        menu = "".join(entry(page) for page in entries)
        groups.append(
            f'<details class="side-group"{opened}><summary data-slot="sidebar-menu-button">'
            f'{icons[topic_id]}<span>{escape(label)}</span>{icons["fold"]}</summary>'
            f'<div class="menu-sub" data-slot="sidebar-menu-sub">{menu}</div></details>'
        )
    return (entry(by_id["ringkasan"], icons[TOP_LEVEL["ringkasan"]]) + "".join(groups)
            + entry(by_id["riwayat-riset"], icons[TOP_LEVEL["riwayat-riset"]]))


def starter_cards(toc, cards, by_id, icons):
    entries = []
    for card in cards:
        page = by_id[card["id"]]
        glyph = icons[page.get("topik") or TOP_LEVEL[page["id"]]]
        entries.append(
            f'<a href="{escape(page["alamat"])}" data-slot="card">'
            f'<span class="card-glyph">{glyph}</span><strong>{escape(card["judul"])}</strong>'
            f'<span class="card-summary">{escape(card["uraian"])}</span>'
            f'<span class="card-arrow">{icons["arrow"]}</span></a>'
        )
    toc.insert(0, '<a href="#mulai-membaca">Mulai membaca</a>')
    return ('<section class="recommended" id="mulai-membaca"><h2>Mulai membaca</h2><div>'
            + "".join(entries) + "</div></section>")


def neighbors_for(page, pages, icons):
    topic = page.get("topik")
    if not topic:
        return ""
    related = [item for item in pages if item.get("topik") == topic]
    index = related.index(page)
    links = []
    for position, label, direction in ((index - 1, "Sebelumnya", "back"), (index + 1, "Berikutnya", "next")):
        if 0 <= position < len(related):
            other = related[position]
            links.append(
                f'<a class="{direction}" href="{escape(other["alamat"])}">'
                f'<span><small>{label}</small><strong>{escape(other["judul"])}</strong></span>{icons["arrow"]}</a>'
            )
    return '<nav class="endnav" aria-label="Urutan baca">' + "".join(links) + "</nav>" if links else ""


def render_pages(stage, config, icons):
    pages = config["halaman"]
    by_id = {page["id"]: page for page in pages}
    by_source = {page["berkas"]: page for page in pages}
    topics = config["topik"]
    addresses = {page["alamat"] for page in pages}
    if not len(by_id) == len(by_source) == len(addresses) == len(pages):
        raise ValueError("ID, berkas sumber, dan alamat halaman harus unik.")
    if any(not re.fullmatch(r"[a-z0-9-]+\.html", address) for address in addresses):
        raise ValueError("Alamat bab harus berupa nama file HTML di direktori utama.")
    if (missing := {page["topik"] for page in pages if page.get("topik")} - topics.keys()):
        raise ValueError(f"Topik belum terdaftar: {missing}")

    shell = Template((SITE / "templates" / "reader.html").read_text(encoding="utf-8"))
    styles = "\n  ".join(f'<link rel="stylesheet" href="assets/styles/{style}.css">' for style in STYLES)
    ui = {name + "_icon": icon for name, icon in icons.items()}
    dashboard = render_dashboard(by_id)
    updated = main_update()
    search_index = []
    for page in pages:
        source = (RESEARCH / page["berkas"]).read_text(encoding="utf-8-sig")
        doc = BeautifulSoup(markdown.markdown(source, extensions=["tables", "sane_lists"]), "html.parser")
        heading = doc.h1
        title = heading.get_text(" ", strip=True).split(" — ", 1)[-1]
        heading.decompose()
        if page.get("data_kasus"):
            add_curriculum_cases(doc, page["data_kasus"])
        convert_links(doc, page["berkas"], by_source)
        ifp_details = []
        if page["jenis"] == "profil-game":
            ifp_details, reference_text, ifp_index = render_library(doc, RESEARCH / "data")
            (stage / IFP_SEARCH).write_text("window.SIGRAK_IFP = " + json.dumps(reference_text, ensure_ascii=False) + ";\n",
                                            encoding="utf-8", newline="\n")
        subtitle = doc.p.extract().decode_contents()
        home = page["jenis"] == "beranda"
        stage_label = f'Tahap {page["tahap"]}' if page.get("tahap") else ""
        date = f'Diperiksa {page["diperiksa"]}' if page.get("diperiksa") else ""
        metadata = ('<p class="page-meta">' + " · ".join(part for part in (stage_label, subtitle, escape(date)) if part)
                    + (updated if home else "") + "</p>")
        start_index = len(search_index)
        toc = index_sections(doc, page, search_index)
        if ifp_details:
            insert_at = next(i + 1 for i in range(start_index, len(search_index))
                             if search_index[i]["href"].endswith("#daftar-konsep-dan-variasi"))
            search_index[insert_at:insert_at] = [
                {"chapter": page["judul"], "title": name, "href": page["alamat"] + anchor, "body": description}
                for name, anchor, description in ifp_index
            ]
        if page["jenis"] == "katalog":
            link_game_profiles(doc, by_id)
        wrap_tables(doc)
        add_directories(doc, pages, topics)
        topic = topics.get(page.get("topik"))
        crumb_topic = f'<span>{escape(topic)}</span><span aria-hidden="true">/</span>' if topic else ""
        breadcrumb = (f'<nav class="crumbs" aria-label="Jejak navigasi"><a href="index.html">Panduan SIGRAK</a>'
                      f'<span aria-hidden="true">/</span>{crumb_topic}'
                      f'<span aria-current="page">{escape(page["judul"])}</span></nav>') if not home else ""
        source_url = page.get("sumber")
        source_link = f'<a href="{escape(source_url)}">{icons["external"]} Sumber utama</a>' if source_url else ""
        features = ["reader.js", "navigation.js"]
        if page.get("skrip"):
            features.append(page["skrip"])
        scripts = "\n  ".join(f'<script defer src="assets/scripts/{escape(script)}"></script>' for script in features)
        start = ""
        page_styles = styles
        if home:
            start = starter_cards(toc, config["mulai"], by_id, icons) + dashboard
            page_styles += '\n  <link rel="stylesheet" href="assets/styles/features/dashboard.css">'
            if dashboard:
                toc.insert(1, '<a href="#cakupan-riset">Cakupan riset</a>')
        values = dict(
            **ui, styles=page_styles, scripts=scripts, sidebar=sidebar_for(page, by_id, pages, topics, icons),
            breadcrumb=breadcrumb, title=escape(title), metadata=metadata, source=source_link, start=start,
            intro='<p class="intro">Riset pasar dan rancangan aplikasi untuk guru, kepala sekolah, dan pengawas SD/MI di Indonesia.</p>' if home else "",
            toc="".join(toc), article=str(doc), neighbors=neighbors_for(page, pages, icons),
            home_current=' aria-current="page"' if home else "",
        )
        (stage / page["alamat"]).write_text(shell.substitute(values), encoding="utf-8", newline="\n")
        for filename, name, key, profile in ifp_details:
            back = f'{page["alamat"]}#konsep-{escape(key)}'
            detail = values | dict(
                title=escape(name), metadata="", toc='<a href="#contoh">Contoh dari sumber</a>',
                scripts="\n  ".join(f'<script defer src="assets/scripts/{script}"></script>' for script in ("reader.js", "navigation.js")),
                breadcrumb=(f'<nav class="crumbs" aria-label="Jejak navigasi"><a href="index.html">Panduan SIGRAK</a>'
                            f'<span aria-hidden="true">/</span><a href="{back}">{escape(page["judul"])}</a></nav>'),
                article=profile, neighbors=f'<p><a href="{back}">Kembali ke pustaka aktivitas IFP</a></p>',
            )
            (stage / filename).write_text(shell.substitute(detail), encoding="utf-8", newline="\n")
    (stage / SEARCH).write_text("window.SIGRAK_SEARCH = " + json.dumps(search_index, ensure_ascii=False) + ";\n",
                                encoding="utf-8", newline="\n")


def publish(stage, previous):
    """Tukar berkas hasil build tanpa mengganti direktori yang dipantau Wrangler."""
    old_files = set()
    for path in OUTPUT.rglob("*"):
        if path.is_symlink() or path.is_junction():
            raise ValueError(f"Aset hasil build berupa tautan: {path}")
        if path.is_file():
            old_files.add(path.relative_to(OUTPUT))
    new_files = {path.relative_to(stage) for path in stage.rglob("*") if path.is_file()}
    # Pasang aset sebelum halaman. Hapus berkas lama setelah rute baru tersedia.
    updates = sorted(new_files, key=lambda path: (path.suffix == ".html", path.as_posix()))
    removals = sorted(old_files - new_files)
    replaced = []
    try:
        for relative in updates + removals:
            target = OUTPUT / relative
            backup = previous / relative
            if relative in old_files:
                backup.parent.mkdir(parents=True, exist_ok=True)
                copyfile(target, backup)
            target.parent.mkdir(parents=True, exist_ok=True)
            if relative in new_files:
                (stage / relative).replace(target)
            else:
                target.unlink()
            replaced.append(relative)
    except OSError:
        for relative in reversed(replaced):
            target = OUTPUT / relative
            if relative in old_files:
                (previous / relative).replace(target)
            else:
                target.unlink()
        raise


def build():
    if OUTPUT.is_symlink() or OUTPUT.is_junction():
        raise ValueError(f"Direktori hasil build berupa tautan: {OUTPUT}")
    icons = json.loads(subprocess.check_output(["node", str(ROOT / "scripts" / "icons.mjs")], encoding="utf-8"))
    package_license = ROOT / "node_modules" / "@hugeicons" / "core-free-icons" / "LICENSE.md"
    with TemporaryDirectory(prefix=".browser-build-", dir=ROOT) as tmp:
        work = Path(tmp)
        stage = work / "public"
        previous = work / "previous"
        copytree(STATIC, stage)
        license_path = stage / ICON_LICENSE
        license_path.parent.mkdir(parents=True, exist_ok=True)
        license_path.write_text(package_license.read_text(encoding="utf-8"), encoding="utf-8", newline="\n")
        render_pages(stage, read_manifest(), icons)
        subprocess.run(["node", "scripts/bundle_account.mjs", str(stage / ACCOUNT_SCRIPT)], cwd=ROOT, check=True)
        result = check(stage)
        publish(stage, previous)
    print(result)


if __name__ == "__main__":
    build()
