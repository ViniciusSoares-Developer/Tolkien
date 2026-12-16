#!/bin/sh

set -e

echo "Initializing application..."

if [ -z "${APP_KEY}" ]; then
  echo "APP_KEY is not set. Generating a new key..."
  node ace generate:key
fi

if [ -z "${WHATSAPP_ENCRYPTION_KEY}" ]; then
  echo "WHATSAPP_ENCRYPTION_KEY is not set. Generating a new key..."
  node ace generate:whatsapp-key
fi

echo "Running migrations..."
node ace migration:run --force

echo "Starting the application..."
exec "$@"
