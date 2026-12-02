"""Local UI QA server: isolated synthetic workspace, no external AI calls."""
from pathlib import Path
import os
import sys

ROOT = Path(__file__).resolve().parents[2]
os.chdir(ROOT / 'backend')
sys.path.insert(0, str(ROOT / 'backend'))
for key in ('GEMINI_API_KEY', 'GEMINI_API_KEYS'):
    os.environ.pop(key, None)
os.environ['DATABASE_URL'] = 'sqlite:///' + (ROOT / 'frontend' / 'qa' / 'local-ui.db').as_posix()
os.environ['STATIC_DIR'] = str(ROOT / 'frontend' / 'dist')
os.environ['JUDGE_ACCOUNTS'] = 'judge_01:local-demo-only'
os.environ['JWT_SECRET'] = 'local-ui-qa-synthetic-session'
os.environ['RATE_LIMIT_ENABLED'] = '0'

if __name__ == '__main__':
    import uvicorn
    uvicorn.run('app.main:app', host='127.0.0.1', port=8000)
