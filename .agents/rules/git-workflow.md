# Regla: Flujo de trabajo con Git

## Nombre
`git-workflow`

## Alcance
Todos los commits, ramas y pull requests del repositorio.

## Justificación
- El historial mezcla mensajes libres (`"Fix config issues"`, `"Adapt readmes"`, `"Frontend tests"`) con *Conventional Commits* (`feat: use Vite API proxy and document frontend env setup`, `docs(phase-1): add architecture, conventions and risk findings with actionable rules`). Así es difícil generar changelogs o entender el alcance de un cambio.
- El repositorio no tenía CI (**D1**). Corregido: [ci.yml](../../.github/workflows/ci.yml) ejecuta en cada push a `main` y en cada PR los mismos chequeos que §4, más la validación de los compose y el build de las imágenes de producción.
- El repo es un fork: `origin` es `4GeeksAcademy/ai-eng-financial-dashboard-context-project.lb` y `upstream` es `4GeeksAcademy/ai-eng-financial-dashboard-context-project`.

## Guía

### 1. Conventional Commits
Formato: `<tipo>(<ámbito opcional>): <descripción en imperativo, en inglés, en minúsculas>`

| Tipo | Uso | Ejemplo real o esperado |
|---|---|---|
| `feat` | funcionalidad nueva | `feat: use Vite API proxy and document frontend env setup` |
| `fix` | corrección de bug | `fix(frontend): derive dashboard period from API data` |
| `docs` | solo documentación | `docs(phase-1): audit handover, execution instructions, and record verification trail` |
| `test` | solo tests | `test(backend): add 422 cases for metrics endpoints` |
| `refactor` | sin cambio de comportamiento | `refactor(backend): move business_type filter into filter_movements` |
| `chore` | tooling, deps, config | `chore(docker): use npm ci in frontend image` |

- Ámbitos recomendados: `backend`, `frontend`, `docker`, `agents`, `phase-N`.
- ❌ Evitar: `"Fix config issues"`, `"Adapt readmes"` (sin tipo ni ámbito claros).
- Si el commit lo genera o asiste una IA, añadir el trailer `Co-authored-by` correspondiente.

### 2. Commits atómicos
- Un commit = un cambio lógico. No mezclar en el mismo commit un refactor con un fix, ni código con cambios de documentación no relacionados.
- Código, tests y documentación del **mismo** cambio sí van juntos (p. ej. un endpoint nuevo + su test + la tabla del README).

### 3. Ramas y pull requests
- `main` siempre debe estar en verde: tests, lint y build pasan. El estado lo da el workflow `CI`; no se fusiona un PR con la CI en rojo.
- Los cambios no triviales se hacen en una rama `<tipo>/<descripcion-corta>` (p. ej. `fix/dashboard-period-label`) y entran por PR.
- La descripción del PR enlaza los hallazgos que resuelve (IDs de [hallazgos.md](../../hallazgos.md), p. ej. `A6`, `D6`) o los desajustes de [verificar.md](../../verificar.md) (`X1`…`X9`).

### 4. Antes de hacer commit
```bash
docker compose exec backend  python -m pytest -q
docker compose exec frontend npm test
docker compose exec frontend npm run lint
docker compose exec frontend npm run build
git status --short   # revisar que no se cuelan archivos ajenos al cambio
```

### 5. Qué no se versiona
- Secretos y `.env` (ya ignorados en [.gitignore](../../.gitignore); solo se versiona `.env.example`).
- Artefactos: `node_modules/`, `dist/`, `coverage/`, `__pycache__/`, `.pytest_cache/`.
- Archivos personales de `.vscode/` (salvo las excepciones explícitas del `.gitignore`).

### 6. Sincronizar con upstream
```bash
git fetch upstream
git merge upstream/main   # o rebase si la rama no es compartida
```
