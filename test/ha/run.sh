#!/bin/bash
# Builds the card and tests it inside a real Home Assistant. Needs uv and Node 22.
set -e
cd "$(dirname "$0")"
[ -x .venv/bin/hass ] || { uv venv -q --python 3.14 .venv; uv pip install -q -p .venv/bin/python -r requirements.txt; }
[ -n "$SKIP_BROWSER_INSTALL" ] || .venv/bin/playwright install ${BROWSER_DEPS:+--with-deps} chromium
(cd ../.. && npm run -s build)
exec .venv/bin/python run.py
