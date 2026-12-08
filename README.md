# web

Repositório de teste da factory: lista em `GET /` os itens da `api`; `GET /health` responde `ok`.

- `API_URL`: endereço da `api` (no compose, definido por `WEB_API_URL`, padrão `http://api:8000`).
- Sozinho, `/` responde 502: a `api` sobe junto pelo `compose.yaml` do workspace.

Linux/WSL2, Python 3.12, Docker Compose v2.20+:

```bash
python3 -m unittest discover -s tests
docker compose up -d --build --wait   # porta 8001; mude com WEB_PORT
docker compose down -v
```
