# Helio Monitor API

This is fictional sample data for the demo.

## Access

The REST API is included in Pro and Enterprise plans. Create an API token under Settings → API tokens. Tokens are scoped to one organisation and can be read-only or read-write. Send the token in the Authorization header as a bearer token.

## Base URL and versioning

All endpoints live under https://api.helio.example/v2. Version 1 was retired in March 2025. Breaking changes are announced 6 months in advance on the changelog page.

## Main endpoints

- GET /sites: list sites with their capacity, location and status.
- GET /sites/{id}/readings: time series for a site. Parameters: from, to, interval (1m, 15m, 1h or 1d) and metrics.
- GET /sites/{id}/alerts: open and recent alerts for a site.
- POST /alerts/{id}/acknowledge: acknowledge an alert. Needs a read-write token.

Raw 1-minute readings are only available for the last 90 days, the same as in the web app. Older ranges must use interval 1h or 1d.

## Rate limits

Each token can make 600 requests per minute. Responses include the headers X-RateLimit-Remaining and X-RateLimit-Reset. Going over the limit returns HTTP 429; wait until the reset time before retrying.

## Webhooks

Webhooks send alert events as JSON to an HTTPS URL you choose. Each request is signed with an HMAC-SHA256 signature in the X-Helio-Signature header, so you can check that it came from Helio. Failed deliveries are retried 5 times over 2 hours.
