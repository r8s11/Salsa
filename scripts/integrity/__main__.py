"""Run from the repository root: python -m scripts.integrity MODE."""

import argparse
import json
import sys
from datetime import datetime, timezone

from .engine import parity, shadow
from .policies import POLICIES, checks

MAX_INPUT = 256 * 1024


def read_input():
    data = sys.stdin.buffer.read(MAX_INPUT + 1)
    if len(data) > MAX_INPUT:
        raise ValueError('Input exceeds 256 KiB')
    return json.loads(data)


def main():
    parser = argparse.ArgumentParser(description='Report Salsa Segura policy and integrity findings; never enforce them.')
    parser.add_argument('mode', choices=('check', 'parity', 'shadow'))
    mode = parser.parse_args().mode
    report = {'version': 1, 'mode': mode, 'generated_at': datetime.now(timezone.utc).isoformat()}
    try:
        if mode == 'check':
            report['checks'] = list(checks())
        elif mode == 'parity':
            report['observations'] = parity(POLICIES, read_input())
            observed = {item['policy'] for item in report['observations'] if item['outcome'] != 'inconclusive'}
            report['model_only'] = sorted(POLICIES.keys() - observed)
        else:
            payload = read_input()
            report['rows'] = shadow(payload)
            if 'batch_id' in payload:
                report['batch_id'] = payload['batch_id']
    except ValueError as error:
        print(f'Integrity input rejected: {error}', file=sys.stderr)
        return 2
    print(json.dumps(report, indent=2, sort_keys=True))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
