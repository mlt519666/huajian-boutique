"""Exit non-zero on unhealthy upstream or recent slow/error requests for a local alert runner."""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import sys
from urllib.request import urlopen


def count_recent(log, now, seconds=300, threshold=1):
    errors = slow = 0
    with Path(log).open('rb') as stream:
        # Bounded tail scan. Skip a partial first record when reading a large file.
        stream.seek(0, 2)
        if stream.tell() > 2**23:
            stream.seek(-2**23, 2)
            stream.readline()
        else:
            stream.seek(0)
        for record in stream:
            stamp, _, code, latency = record.decode('ascii').split()
            age = (now - datetime.fromisoformat(stamp)).total_seconds()
            if 0 <= age <= seconds:
                errors += int(code) >= 500
                slow += float(latency) >= threshold
    return errors, slow


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--log', default='/var/log/nginx/boutique.log')
    args = parser.parse_args()
    try:
        with urlopen('http://127.0.0.1:18797/api/health',timeout=3) as result:
            healthy=json.load(result).get('ok') is True
        errors, slow=count_recent(args.log,datetime.now(timezone.utc))
    except (OSError, ValueError, AttributeError, TypeError):
        print('ALERT boutique health or log unavailable', file=sys.stderr)
        return 2
    failed=not healthy or errors or slow
    print('ALERT' if failed else 'OK', f'healthy={healthy} 5xx={errors} slow={slow}')
    return int(bool(failed))


if __name__=='__main__':
    sys.exit(main())
