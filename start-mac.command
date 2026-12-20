#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null; then echo "Node.js is not installed. Get it from https://nodejs.org and run this again."; read; exit 1; fi
[ -d node_modules ] || npm install
(sleep 2; open http://localhost:3000/host) &
node server.js
