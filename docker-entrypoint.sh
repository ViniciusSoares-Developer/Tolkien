#!/bin/sh

set -e

echo "Initializing application..."

if [ -z "${APP_KEY}" ]; then
  echo "APP_KEY is not set. Generating a new key..."
  node ace generate:key
fi

# Chaves do WhatsApp (sessões e mensagens): gera só as que faltam, nos arquivos
# de WHATSAPP_*_KEY_FILE (volume de secrets). As que já existem são mantidas.
node ace generate:whatsapp-key --missing

echo "Running migrations..."
node ace migration:run --force

echo "Starting the application..."
exec "$@"
