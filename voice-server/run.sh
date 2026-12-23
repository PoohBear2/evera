#!/bin/sh
# Starts the Evera voice server. First run: creates the environment and downloads the model (about 3 GB).
cd "$(dirname "$0")" || exit 1
if [ ! -x .venv/bin/python ]; then
  uv venv --python 3.11 .venv && uv pip install --python .venv/bin/python -r requirements.txt || exit 1
fi
exec .venv/bin/python server.py
