#!/usr/bin/env bash
set -o errexit
set -o nounset
set -o pipefail

# Azure pode conter dados existentes. Confira as migrations sem alterar o banco.
python manage.py migrate --check
exec gunicorn config.wsgi:application --bind "0.0.0.0:${PORT:-10000}" --workers 2 --threads 2 --timeout 120 --access-logfile - --error-logfile -
