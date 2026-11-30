"""Siapkan salinan luring dari keluaran yang sudah diperiksa."""
import argparse
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

from check_site import check
from site_paths import ACCOUNT_SCRIPT, OUTPUT


def archive(destination):
    if destination.resolve().is_relative_to(OUTPUT):
        raise ValueError("Simpan arsip di luar direktori browser/.")
    check()
    destination.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(destination, "w", ZIP_DEFLATED, compresslevel=6) as zipped:
        for path in sorted(OUTPUT.rglob("*")):
            if path.is_file() and path.relative_to(OUTPUT).as_posix() != ACCOUNT_SCRIPT:
                zipped.write(path, path.relative_to(OUTPUT).as_posix())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    archive(parser.parse_args().destination)
