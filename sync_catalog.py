"""Sync catalog.py -> public/catalog.js (Single Source of Truth for Python & JS)."""
import json
from pathlib import Path
import catalog

ROOT = Path(__file__).resolve().parent

def main():
    payload = {
        'DEPTS': catalog.DEPTS,
        'CATALOG_200': catalog.CATALOG_200,
        'WHOLESALERS': catalog.WHOLESALERS,
        'FIXTURE_CATS': catalog.FIXTURE_CATS,
        'FIXTURE_PROTOTYPES': catalog.FIXTURE_PROTOTYPES,
        'FIXTURES_60': catalog.FIXTURES_60,
        'FLOOR_ZONES': catalog.FLOOR_ZONES,
        'FLOOR_TEMPLATES': catalog.FLOOR_TEMPLATES,
        'FLOOR_BLUEPRINTS': catalog.FLOOR_BLUEPRINTS,
        'B1_STYLES': catalog.B1_STYLES,
        'B1_EVENTS': catalog.B1_EVENTS,
        'STORE_EVENTS': catalog.STORE_EVENTS,
        'UPPER_STYLES': catalog.UPPER_STYLES,
        'CUSTOMER_SEGMENTS': catalog.CUSTOMER_SEGMENTS,
        'COOP_SERVICES': catalog.COOP_SERVICES,
        'SPEED_LEVELS': catalog.SPEED_LEVELS,
        'BRANCH_SPECS': catalog.BRANCH_SPECS,
        'DECOR_THEMES': catalog.DECOR_THEMES,
        'STAFF_ROLES': catalog.STAFF_ROLES,
        'STAFF_NAMES': catalog.STAFF_NAMES,
        'COMMISSIONS': catalog.COMMISSIONS,
    }
    js = (
        '// Auto-synced 1:1 from catalog.py (V2.0 人靠衣装)\n'
        '(function(root){\n'
        'root.BOUTIQUE_DATA=' + json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + '\n'
        "})(typeof window!=='undefined'?window:globalThis)\n"
    )
    out = ROOT / 'public' / 'catalog.js'
    out.write_text(js, encoding='utf-8')
    print(f'Synced {out.name}: {len(js)} chars')

if __name__ == '__main__':
    main()
