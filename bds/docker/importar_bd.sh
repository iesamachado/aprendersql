#!/bin/bash
set -o pipefail

# ======================================================
CONTAINER_NAME="mariadb_container"          # Nombre del contenedor
MYSQL_USER="root"                           # Usuario con permisos
MYSQL_PASSWORD="54321Ba##"                  # Contraseña del usuario

# --- Validar argumentos ---
if [ -z "$1" ]; then
  echo "❌ Uso:"
  echo "   $0 <archivo_backup.sql.gz> <nombre_base_datos>   (importa en una BD concreta)"
  echo "   $0 <archivo.sql> [nombre_base_datos]             (si el .sql ya incluye CREATE DATABASE/USE, el 2º argumento es opcional)"
  exit 1
fi

BACKUP_FILE="$1"
DB_NAME="$2"

# --- Verificar que el archivo existe ---
if [ ! -f "$BACKUP_FILE" ]; then
  echo "❌ Archivo $BACKUP_FILE no encontrado."
  exit 2
fi

if [ -n "$DB_NAME" ]; then
  echo "📥 Creando base de datos '$DB_NAME' si no existe..."
  echo "CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\`;" | docker exec -i "${CONTAINER_NAME}" mariadb -u "${MYSQL_USER}" -p"${MYSQL_PASSWORD}" -h 127.0.0.1 -P 3306

  echo "📥 Importando '$BACKUP_FILE' en la base de datos '$DB_NAME'..."
  if [[ "$BACKUP_FILE" == *.gz ]]; then
    gzip -dc "${BACKUP_FILE}" | docker exec -i "${CONTAINER_NAME}" mariadb -u "${MYSQL_USER}" -p"${MYSQL_PASSWORD}" -h 127.0.0.1 -P 3306 "${DB_NAME}"
  else
    docker exec -i "${CONTAINER_NAME}" mariadb -u "${MYSQL_USER}" -p"${MYSQL_PASSWORD}" -h 127.0.0.1 -P 3306 "${DB_NAME}" < "${BACKUP_FILE}"
  fi
else
  echo "📥 Ejecutando script '$BACKUP_FILE' en el contenedor '${CONTAINER_NAME}'..."
  if [[ "$BACKUP_FILE" == *.gz ]]; then
    gzip -dc "${BACKUP_FILE}" | docker exec -i "${CONTAINER_NAME}" mariadb -u "${MYSQL_USER}" -p"${MYSQL_PASSWORD}" -h 127.0.0.1 -P 3306
  else
    docker exec -i "${CONTAINER_NAME}" mariadb -u "${MYSQL_USER}" -p"${MYSQL_PASSWORD}" -h 127.0.0.1 -P 3306 < "${BACKUP_FILE}"
  fi
fi

# --- Verificar resultado ---
if [ $? -eq 0 ]; then
  echo "✅ Importación completada correctamente."
else
  echo "❌ Error durante la importación."
  exit 3
fi
