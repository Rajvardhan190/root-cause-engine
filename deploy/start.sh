#!/bin/sh
# Starts the server in a container, translating a host's usual settings into ours.
set -eu

# PORT is given by the host. Vercel sends visitors to port 80 unless PORT is set there.
if [ -n "${VERCEL:-}" ]; then PORT="${PORT:-80}"; fi
export SERVER_PORT="${PORT:-8080}"

# The site's own address: links, cookies and safety checks depend on it.
if [ -n "${VERCEL_PROJECT_PRODUCTION_URL:-}" ]; then
  PUBLIC_URL="${PUBLIC_URL:-https://$VERCEL_PROJECT_PRODUCTION_URL}"
fi
export PUBLIC_URL="${PUBLIC_URL:-${RENDER_EXTERNAL_URL:-http://localhost:$SERVER_PORT}}"
export CORS_ORIGINS="${CORS_ORIGINS:-$PUBLIC_URL}"

# postgresql://user:password@host/database?... -> the three settings the app uses.
if [ -n "${DATABASE_URL:-}" ]; then
  rest="${DATABASE_URL#*://}"
  login="${rest%%@*}"
  place="${rest#*@}"
  place="${place%%\?*}"
  # Neon's "-pooler" address can't run database migrations; its direct address can.
  place="$(printf '%s' "$place" | sed 's/-pooler\././')"
  export DB_USERNAME="${login%%:*}"
  export DB_PASSWORD="${login#*:}"
  export DB_URL="jdbc:postgresql://$place?sslmode=${DB_SSLMODE:-require}"
  unset DATABASE_URL
fi

# Fits a small (512 MB) free server.
export SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE="${DB_POOL_SIZE:-5}"
exec java ${JAVA_MEMORY:--Xmx240m -XX:MaxMetaspaceSize=160m -XX:ReservedCodeCacheSize=48m -Xss512k} \
  -XX:SharedArchiveFile=app.jsa -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -jar app.jar
