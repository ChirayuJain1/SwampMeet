# Security Policy

## Portfolio Snapshot

This repository is an academic project and is not intended to process real credentials, payments, or sensitive personal information.

## Secrets

Never commit any of the following:

- `.env` files
- SSH private keys (`*.pem`, `*.key`, `id_rsa`)
- Cloud access keys
- Production database exports
- Session tokens or API credentials

Use the provided `.env.example` files as templates and inject real values through local environment files or a secret manager.

## Reporting a Problem

Open a GitHub issue for non-sensitive defects. For a vulnerability that would expose credentials or personal information, contact the repository owner privately rather than posting the details publicly.

## Known Production Gaps

Before any real deployment, add server-issued authentication, endpoint-level authorization, request rate limiting, CSRF protections where applicable, managed object storage, audit logging, dependency scanning, and secret rotation procedures.
