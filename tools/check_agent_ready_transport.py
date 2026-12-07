#!/usr/bin/env python3
"""Check response-header latency and cache revalidation (stdlib only)."""
import argparse
import http.client
import json
import statistics
import time
from urllib.parse import urlsplit

ROUTES = ("/", "/llms.txt", "/data/catalog.json")
VALIDATORS = (("ETag", "If-None-Match"), ("Last-Modified", "If-Modified-Since"))
TARGET_MS = 500
TRANSPORT_ERRORS = (OSError, http.client.HTTPException, ValueError)


def request(base, path, headers=None):
    connection_type = {
        "http": http.client.HTTPConnection,
        "https": http.client.HTTPSConnection,
    }[base.scheme]
    connection = connection_type(base.hostname, base.port, timeout=8)
    try:
        started = time.monotonic_ns()
        connection.request("GET", base.path.rstrip("/") + path, headers=headers or {})
        with connection.getresponse() as response:
            elapsed = (time.monotonic_ns() - started) / 1e6
            return response.status, response.headers, elapsed
    finally:
        connection.close()


def check_route(base, path):
    samples = []
    for _ in range(3):
        status, headers, elapsed = request(base, path)
        if status != 200:
            raise ValueError(f"expected 200, got {status}")
        samples.append(elapsed)

    attempted = {}
    for header, condition in VALIDATORS:
        value = headers.get(header)
        if value and value.strip():
            try:
                status, _, _ = request(base, path, {condition: value})
            except TRANSPORT_ERRORS as error:
                attempted[header] = type(error).__name__
                continue
            attempted[header] = status
            if status == 304:
                return statistics.median(samples), header, attempted
    if not attempted:
        raise ValueError("missing ETag or Last-Modified")
    raise ValueError(f"conditional request expected 304, got {attempted}")


def check(base, smoke):
    failures, evidence = [], []
    target_met = True
    for path in ROUTES:
        try:
            median, validator, attempted = check_route(base, path)
        except TRANSPORT_ERRORS as error:
            reason = str(error) if type(error) is ValueError else type(error).__name__
            failures.append(f"{path}: {reason}")
            continue
        target_met &= median <= TARGET_MS
        evidence.append({
            "path": path,
            "status": 200,
            "median_ttfb_ms": round(median, 3),
            "validator": validator,
            "conditional_status": attempted,
        })

    print(json.dumps({
        "routes": evidence,
        "production_ttfb_target_ms": TARGET_MS,
        "ttfb_target_met": target_met and not failures,
        "smoke": smoke,
    }, sort_keys=True))
    if failures:
        raise SystemExit("; ".join(failures))
    if not smoke and not target_met:
        raise SystemExit("median TTFB exceeds production target")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--smoke", action="store_true", help="report latency without gating on loopback")
    args = parser.parse_args()
    try:
        base = urlsplit(args.base_url)
        port = base.port
    except ValueError:
        parser.error("invalid --base-url")
    if (base.scheme not in ("http", "https") or not base.hostname or
            base.username is not None or base.query or base.fragment or port == 0):
        parser.error("--base-url must be an HTTP(S) URL without credentials, query, or fragment")
    if args.smoke and base.hostname not in ("127.0.0.1", "::1"):
        parser.error("--smoke requires a loopback address")
    check(base, args.smoke)


if __name__ == "__main__":
    main()
