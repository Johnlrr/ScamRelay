"""Backend local riêng cho giao diện upgrade; không đổi source backend."""
import argparse
import os
from pathlib import Path
import sys
import sqlite3

ROOT = Path(__file__).resolve().parents[2]
if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--backend-root', default=str(ROOT / 'backend'))
    parser.add_argument('--port', type=int, default=8001)
    parser.add_argument('--static-dir', default=str(ROOT / 'frontend/dist'))
    parser.add_argument('--live-gemini', action='store_true')
    args = parser.parse_args()
    backend = Path(args.backend_root).resolve()
    with sqlite3.connect(ROOT / 'frontend/qa/upgrade-local.db') as local_db:
        local_db.execute('PRAGMA journal_mode=WAL')
    if args.live_gemini:
        env_file = ROOT / 'ScamRelay.env'
        if env_file.exists():
            for line in env_file.read_text(encoding='utf-8-sig').splitlines():
                key, sep, value = line.partition('=')
                if sep and key in ('GEMINI_API_KEY', 'GEMINI_API_KEYS'):
                    os.environ[key] = value.strip().strip('\"\'')
    else:
        for key in ('GEMINI_API_KEY', 'GEMINI_API_KEYS'):
            os.environ.pop(key, None)
    os.environ.update(DATABASE_URL='sqlite:///' + (ROOT / 'frontend/qa/upgrade-local.db').as_posix(),
                      STATIC_DIR=str(Path(args.static_dir).resolve()), JUDGE_ACCOUNTS='judge_01:local-demo-only,admin:123456,user:123456',
                      JWT_SECRET='upgrade-local-synthetic-session-secret-32-plus', RATE_LIMIT_ENABLED='0', AGENT_CASES='1', RISK_ASSESS='1')
    os.chdir(backend)
    sys.path.insert(0, str(backend))
    import uvicorn
    uvicorn.run('app.main:app', host='127.0.0.1', port=args.port)
