## For Development

### Start dev containers with hot reload:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d
```

This merges the base Compose file (docker-compose.yml) with the development override (docker-compose.dev.yml)
- Mounts your local code so changes are immediately reflected inside the container
- Enables live reload using node --watch