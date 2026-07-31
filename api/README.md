# api/

API *contract* material — the OpenAPI specification for the backend's REST API, versioned separately from the implementation so it can be reviewed, diffed, and (later) used to generate client types or validate requests. This is distinct from `backend/src/routes/`, which is the actual route implementation, and from [docs/API_DESIGN.md](../docs/API_DESIGN.md), which documents API conventions and design decisions in prose.

Currently contains a stub `openapi.yaml` covering the one implemented endpoint (`GET /api/health`). Extend it as real endpoints are added.
