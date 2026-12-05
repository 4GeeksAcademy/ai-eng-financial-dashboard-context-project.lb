# Regla: Entorno de desarrollo (Docker, configuración y DX)

## Nombre
`dev-environment`

## Alcance
- [docker-compose.yml](../../docker-compose.yml), [backend/Dockerfile](../../backend/Dockerfile), [frontend/Dockerfile](../../frontend/Dockerfile)
- [vite.config.ts](../../frontend/vite.config.ts), variables de entorno y archivos `.env*`
- [README.md](../../README.md), [README.es.md](../../README.es.md), `.vscode/`

## Justificación
- El proxy de Vite apuntaba fijo a `http://backend:8000`, que no resuelve fuera de Docker (**D6**, corregido).
- El puerto de `debugpy` (`5678`) no estaba documentado (**D8**, corregido en los README).
- La imagen usa `npm install` en lugar de `npm ci` y no hay `healthcheck` (**D7**).
- `debugpy` y `--reload` están activos en la única configuración que existe (**A7**).

## Guía

### 1. Arranque estándar
```bash
docker compose up --build -d   # levantar
docker compose ps              # ambos servicios en "Up"
docker compose logs -f backend # depurar
docker compose down            # apagar
```
Después de añadir dependencias de npm, hay que reconstruir con `docker compose up --build -V`, porque `/app/node_modules` es un volumen anónimo.

### 2. URLs y puertos
| Servicio | URL | Nota |
|---|---|---|
| Frontend | http://localhost:5173 | Vite dev server con HMR |
| Backend | http://localhost:8000 | uvicorn `--reload` |
| Health | http://localhost:8000/health o http://localhost:5173/health | también a través del proxy |
| API docs | http://localhost:8000/docs | Swagger |
| debugpy | `localhost:5678` | attach remoto; no espera al cliente |

En Codespaces se usa la pestaña **PORTS**, no `localhost` en el navegador.

### 3. Configuración por variables de entorno, sin hostnames fijos
```ts
// ❌ versión anterior de vite.config.ts
proxy: { "/api": { target: "http://backend:8000", changeOrigin: true } }
```

```ts
// ✅ actual
const env = loadEnv(mode, process.cwd(), "");
const apiProxyTarget = env.API_PROXY_TARGET || "http://localhost:8000";
```

```yaml
# ✅ docker-compose.yml
frontend:
  environment:
    - API_PROXY_TARGET=http://backend:8000
```

- Las variables que **no** deben llegar al navegador no llevan el prefijo `VITE_` (p. ej. `API_PROXY_TARGET`).
- Solo `VITE_API_BASE_URL` se expone al cliente.
- Toda variable nueva se documenta en los dos README y en `frontend/.env.example`.

### 4. Separar desarrollo de producción
- `debugpy --listen 0.0.0.0:5678` y `uvicorn --reload` solo en un *target* `dev` del Dockerfile o en `docker-compose.override.yml`.
- El puerto `5678` no se publica fuera del perfil de desarrollo.

### 5. Builds reproducibles
- Frontend: `RUN npm ci` (existe `package-lock.json`).
- Backend: dependencias con versión fijada.
- El backend declara un `healthcheck` sobre `/health`, y el frontend usa `depends_on: { backend: { condition: service_healthy } }`.

### 6. Documentación sincronizada
Cualquier cambio en puertos, variables, comandos o endpoints se refleja en el mismo commit en [README.md](../../README.md) **y** [README.es.md](../../README.es.md), que deben decir lo mismo.

### 7. Atajos y depuración
- Comandos habituales expuestos como tareas (`Makefile` o `.vscode/tasks.json`).
- Si se versiona `.vscode/launch.json` para el attach a `debugpy`, hay que añadir la excepción `!.vscode/launch.json` en [.gitignore](../../.gitignore), que hoy solo permite `extensions.json`.
