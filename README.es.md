# Panel de Métricas Financieras

<!-- hide -->

Por [@marcogonzalo](https://github.com/marcogonzalo) y [otros contribuidores](https://github.com/4GeeksAcademy/ai-eng-financial-dashboard-context-project/graphs/contributors) en [4Geeks Academy](https://4geeksacademy.com/)

[![build by developers](https://img.shields.io/badge/build_by-Developers-blue)](https://4geeks.com)
[![4Geeks Academy](https://img.shields.io/twitter/follow/4geeksacademy?style=social&logo=x)](https://x.com/4geeksacademy)

_These instructions are [available in English](./README.md)._

**Antes de empezar**: 📗 [Lee las instrucciones](https://4geeks.com/es/lesson/como-comenzar-un-proyecto-de-codificacion) sobre cómo comenzar un proyecto de programación.

<!-- endhide -->

---

_Dashboard de métricas financieras con frontend en React + TypeScript y backend en FastAPI._

## Pasos recomendados

1. Haz un fork de este repositorio a tu cuenta.
2. Abre tu fork en GitHub Codespaces o clónalo y ejecútalo en tu entorno local.
3. Ejecuta tu agente de IA para inspeccionar frontend y backend.
4. Documenta las reglas propuestas y el banco de memoria en tu fork.
5. Ajusta y valida las reglas hasta que sean aplicables al flujo real del proyecto.

## Estructura esperada del directorio para agentes

```text
./.agents
└─ /rules
   └─ <nombre-regla>.md
└─ /skills
   └─ /<nombre-skill>
      └─ /SKILL.md
```

## Cómo ejecutar en local

```bash
docker compose up --build
```

El frontend usa por defecto el proxy de Vite para `/api` y `/health`, así que no necesitas variables de entorno extra con Docker Compose ni en Codespaces.
El destino del proxy se lee de `API_PROXY_TARGET`: Docker Compose lo define como `http://backend:8000` y, si ejecutas `npm run dev` directamente en tu máquina, usa por defecto `http://localhost:8000`.
Si necesitas que el navegador llame directamente a otro backend (sin pasar por el proxy), copia `frontend/.env.example` como `.env` y define `VITE_API_BASE_URL`. El backend debe permitir entonces el origen de ese frontend: define en el backend `CORS_ALLOW_ORIGINS` con una lista de orígenes separados por comas (por defecto: `http://localhost:5173,http://127.0.0.1:5173`).

- Frontend: http://localhost:5173
- Backend: http://localhost:8000 (health check: http://localhost:8000/health, también accesible vía proxy en http://localhost:5173/health)
- Documentación API: http://localhost:8000/docs
- Depurador de Python (debugpy): `localhost:5678` — conéctate desde VS Code con una configuración "Python: Remote Attach" (el backend arranca sin esperar al depurador)

Las dependencias de Python del backend tienen versión fijada: las de ejecución en `backend/requirements.txt` y las de desarrollo y test (`debugpy`, `pytest`, `pytest-cov`, `httpx2`) en `backend/requirements-dev.txt`, que solo instala la imagen de desarrollo.

### Stack tipo producción

```bash
docker compose -f docker-compose.prod.yml up --build -d
```

- App: http://localhost:8080. nginx sirve el frontend compilado y hace de proxy de `/api` y `/health` hacia el backend.
- El backend ejecuta `uvicorn` sin depurador, sin `--reload` y sin dependencias de desarrollo, y no se publica en el host.

### Endpoints de la API y uso en el frontend

La interfaz del dashboard obtiene todas sus cifras de agregaciones del backend (sin cálculos de negocio en el navegador):

| Elemento de la interfaz | Endpoint |
|---|---|
| Etiqueta de periodo y selector de segmento All / B2B / B2C | `GET /api/metrics/facets` |
| Tarjetas KPI y los dos gráficos mensuales | `GET /api/metrics/summary?group_by=month` |
| Tarjeta "Latest Period vs. Previous" (último mes vs. periodo anterior de igual duración) | `GET /api/metrics/comparison` |
| Tarjeta "Top Outcome Categories" | `GET /api/metrics/categories/top?operation_type=outcome&limit=5` |
| Tarjeta "Outcome Alerts" (umbral 30 %) | `GET /api/metrics/alerts?group_by=month&threshold=0.3` |

El selector de segmento añade `business_type=B2B|B2C` a las cuatro últimas peticiones. Por eso la interfaz no llama a `/api/metrics/b2b` ni a `/api/metrics/b2c` (equivalen a filtrar por `business_type`), ni al listado de movimientos `/api/metrics`; siguen disponibles para clientes de la API. Puedes explorarlos en `/docs`.

Los parámetros inválidos devuelven `422`, también un rango de fechas en el que `start_date` es posterior a `end_date`.

---

Este y muchos otros proyectos son construidos por estudiantes como parte de los [Coding Bootcamps](https://4geeksacademy.com/) de 4Geeks Academy. Encuentra más acerca de los [cursos](https://4geeksacademy.com/es/comparar-programas) de [Ingeniería de IA](https://4geeksacademy.com/es/coding-bootcamps/ingenieria-ia), [Data Science & Machine Learning](https://4geeksacademy.com/es/coding-bootcamps/curso-datascience-machine-learning), [Ciberseguridad](https://4geeksacademy.com/es/coding-bootcamps/curso-ciberseguridad) y [Full-Stack Software Developer con IA](https://4geeksacademy.com/es/coding-bootcamps/programador-full-stack).
