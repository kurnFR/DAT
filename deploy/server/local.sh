# Shared by the server commands and the scheduled backup.
if [[ ${DOCKER_HOST:-unix://} != unix://* ||
      $(docker context inspect --format '{{.Endpoints.docker.Host}}') != unix://* ]]; then
  echo 'Use the local Docker socket for DAT.' >&2
  exit 1
fi
compose() { docker compose -p dat-server -f deploy/server/compose.yaml "$@"; }
