# Shared by the server commands and the scheduled backup.
if [[ ${DOCKER_HOST:-unix://} != unix://* ||
      $(docker context inspect --format '{{.Endpoints.docker.Host}}') != unix://* ]]; then
  echo 'Use the local Docker socket for DAT.' >&2
  exit 1
fi
compose() { docker compose -p dat-server -f deploy/server/compose.yaml "$@"; }

# Initial installs and recovery of a stopped service remain independent.
release_running_pair() {
  local target id
  for target in server standalone; do
    id=$(docker compose -p "dat-$target" -f "deploy/$target/compose.yaml" ps --status running -q web)
    [[ -n "$id" ]] || return 0
  done
  exec deploy/release
}
