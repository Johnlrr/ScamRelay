"""Server kiểm thử hai hướng: workspace tổng hợp riêng, không cấu hình khóa gọi Gemini."""

import argparse
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8014)
    args = parser.parse_args()
    os.chdir(ROOT / "backend")
    sys.path.insert(0, str(ROOT / "backend"))
    for key in ("GEMINI_API_KEY", "GEMINI_API_KEYS"):
        os.environ.pop(key, None)
    os.environ.update({
        "DATABASE_URL": "sqlite:///" + (ROOT / "frontend/qa/r4-ui.db").as_posix(),
        "STATIC_DIR": str(ROOT / "frontend/dist"),
        "JUDGE_ACCOUNTS": "judge_01:local-demo-only",
        "JWT_SECRET": "r4-local-synthetic-session-only-32-plus-characters",
        "RATE_LIMIT_ENABLED": "0",
        "COACHED_CHALLENGE": "1", "INFLOW_RECIPIENT_EVIDENCE": "1", "INFLOW_SIGNAL": "1",
    })
    import uvicorn

    uvicorn.run("app.main:app", host="127.0.0.1", port=args.port)
