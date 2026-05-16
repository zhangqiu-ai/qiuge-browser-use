# QiuGe Helper Site Discovery

Use this skill when an agent needs factual product, download, documentation, or
API-discovery context from `https://qiugeapp.zhangqiu.pro`.

## What the site exposes

- Marketing pages for the product, scenarios, FAQ, and downloads.
- Product documentation under `/docs`.
- Release updates under `/updates`.
- API discovery metadata under `/.well-known/api-catalog`.
- OpenAPI description under `/.well-known/qiuge-cloud-api.openapi.json`.

## How to navigate

1. Start from the homepage or `/.well-known/api-catalog`.
2. Use `/docs/cloud-api` for the documented cloud API subset.
3. Use `/download` for current Windows installer facts.
4. Use `/updates` for user-visible release history.

## Constraints

- Treat `/admin` as operator-only and do not use it for public product answers.
- Do not use `/download/windows` as a documentation page; it is a download relay.
- The public cloud API uses bearer tokens and custom login flows, not OAuth or
  OIDC discovery.
- The site does not currently publish a public MCP server card.

## Useful URLs

- Homepage: `https://qiugeapp.zhangqiu.pro/`
- API catalog: `https://qiugeapp.zhangqiu.pro/.well-known/api-catalog`
- OpenAPI: `https://qiugeapp.zhangqiu.pro/.well-known/qiuge-cloud-api.openapi.json`
- Cloud API docs: `https://qiugeapp.zhangqiu.pro/docs/cloud-api`
- Download page: `https://qiugeapp.zhangqiu.pro/download`
