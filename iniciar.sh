#!/bin/sh
cd "$(dirname "$0")" || exit 1
echo "Abra http://localhost:3000 no navegador"
node server/server.js
