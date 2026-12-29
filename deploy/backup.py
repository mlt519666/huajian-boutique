"""Online snapshot of the single writer. Never replace the active save."""
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
import argparse
import os
import sqlite3


def snapshot(source, directory):
    source = Path(source).resolve(strict=True)
    directory = Path(directory)
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    target = directory / f'save-{stamp}.sqlite'
    partial = target.with_suffix('.partial')
    os.close(os.open(partial, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600))
    try:
        with closing(sqlite3.connect(source.as_uri()+'?mode=rw', uri=True)) as src:
            checkpoint = src.execute('PRAGMA wal_checkpoint(PASSIVE)').fetchone()
            with closing(sqlite3.connect(partial)) as dest:
                src.backup(dest, pages=128, sleep=.1)
                if dest.execute('PRAGMA integrity_check').fetchall() != [('ok',)]:
                    raise RuntimeError('SQLite integrity check failed')
                if dest.execute('SELECT count(*) FROM state').fetchone() != (1,):
                    raise RuntimeError('Unexpected save structure')
                dest.execute('PRAGMA journal_mode=DELETE')
        partial.rename(target)
        print('SQLite backup verified', target.name, 'WAL checkpoint', checkpoint)
        return target
    finally:
        partial.unlink(missing_ok=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('source')
    parser.add_argument('directory')
    args = parser.parse_args()
    snapshot(args.source, args.directory)
