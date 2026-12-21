#!/bin/zsh
# Double-click on a Mac to start Environments. Same as: python3 serve.py
cd "$(dirname "$0")"
command -v python3 >/dev/null || { echo "Python 3 is missing. Install it from python.org or with: brew install python"; read -k1; exit 1; }
exec python3 serve.py
