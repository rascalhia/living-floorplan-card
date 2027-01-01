#!/bin/bash
# Builds the card and tests it inside a real Home Assistant. Needs uv and Node 22.
# HA_CHANNEL=newest uses the newest Home Assistant, betas included, instead of the pinned one.
set -e
cd "$(dirname "$0")"
VENV=.venv
[ "$HA_CHANNEL" = newest ] && VENV=.venv-newest
PY=$VENV/bin/python
[ -x "$PY" ] || uv venv -q --python 3.14 $VENV
if [ "$HA_CHANNEL" = newest ]; then
  uv pip install -q -p $PY --upgrade --prerelease=allow homeassistant
  # cada versao do HA pede uma versao exata do frontend
  FRONTEND=$($PY -c "import json,importlib.util as u,os;d=os.path.dirname(u.find_spec('homeassistant').origin);print(next(r for r in json.load(open(d+'/components/frontend/manifest.json'))['requirements'] if r.startswith('home-assistant-frontend')))")
  uv pip install -q -p $PY "$FRONTEND" "$(grep '^playwright' requirements.txt)"
else
  uv pip install -q -p $PY -r requirements.txt
fi
echo "Home Assistant $($VENV/bin/hass --version)"
[ -n "$SKIP_BROWSER_INSTALL" ] || $VENV/bin/playwright install ${BROWSER_DEPS:+--with-deps} chromium
(cd ../.. && npm run -s build)
exec $PY run.py
