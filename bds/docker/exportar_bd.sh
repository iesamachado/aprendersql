#!/bin/bash
set -o pipefail

# --- Configuración (ajusta a tu entorno) ---
CONTAINER_NAME="mariadb_container"          # Nombre del contenedor
MYSQL_USER="root"                           # Usuario con permisos
MYSQL_PASSWORD_VAR="54321Ba##"              # Contraseña usada en el contenedor
BACKUP_DIR="./copias"                       # Carpeta donde se guardarán los backups

# --- Validar argumentos ---
if [ -z "$1" ]; then
  echo "❌ Uso: $0 <nombre_base_datos>"
  exit 1
fi

DB_NAME="$1"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.sql.gz"

# --- Crear carpeta de backups si no existe ---
mkdir -p "$BACKUP_DIR"

# --- Ejecutar el dump dentro del contenedor ---
echo "📦 Exportando base de datos '${DB_NAME}' desde el contenedor '${CONTAINER_NAME}'..."

docker exec "$CONTAINER_NAME" mariadb-dump -u"${MYSQL_USER}" -p"${MYSQL_PASSWORD_VAR}" \
  --routines --triggers --events \
  --single-transaction --quick --lock-tables=false \
  "${DB_NAME}" | gzip > "$BACKUP_FILE"

# --- Verificar resultado ---
if [ $? -eq 0 ]; then
  echo "✅ Backup completado: $BACKUP_FILE"
else
  echo "❌ Error al generar el backup."
  exit 2
fi
