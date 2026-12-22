from __future__ import annotations

import asyncio
import math
import time
from collections import deque

from fastapi import HTTPException, Request


def client_ip(request: Request) -> str:
    for header in ("cf-connecting-ip", "x-forwarded-for", "x-real-ip"):
        raw = request.headers.get(header)
        if raw:
            candidate = raw.split(",")[0].strip()
            if candidate:
                return candidate
    return request.client.host if request.client and request.client.host else "unknown"


class SlidingWindowRateLimiter:
    def __init__(self, window_seconds: int = 60, max_Tracked_keys: int = 4096):
        self.window_seconds = window_seconds
        self.max_tracked_keys = max_Tracked_keys
        self._hits: dict[tuple[str, str], deque[float]] = {}
        self._lock = asyncio.Lock()

    async def check(self, scope: str, key: str, limit: int) -> tuple[bool, int]:
        if limit <= 0:
            return True, 0
        now = time.monotonic()
        cutoff = now - self.window_seconds
        bucket_key = (scope, key)
        async with self._lock:
            if len(self._hits) > self.max_tracked_keys:
                self._prune_locked(cutoff)
            bucket = self._hits.get(bucket_key)
            if bucket is None:
                bucket = deque()
                self._hits[bucket_key] = bucket
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                retry_after = max(1, math.ceil(self.window_seconds - (now - bucket[0])))
                return False, retry_after
            bucket.append(now)
            return True, 0

    def _prune_locked(self, cutoff: float) -> None:
        empty_keys = []
        for bucket_key, bucket in self._hits.items():
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if not bucket:
                empty_keys.append(bucket_key)
        for bucket_key in empty_keys:
            self._hits.pop(bucket_key, None)

    async def reset(self) -> None:
        async with self._lock:
            self._hits.clear()


rate_limiter = SlidingWindowRateLimiter()


async def enforce_rate_limit(request: Request, *, scope: str, limit: int, enabled: bool) -> None:
    if not enabled:
        return
    ip = client_ip(request)
    allowed, retry_after = await rate_limiter.check(scope, ip, limit)
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail={
                "code": "RATE_LIMITED",
                "message": "Terlalu banyak permintaan dari alamat Anda. Coba lagi sebentar.",
                "fields": {},
            },
            headers={"Retry-After": str(retry_after)},
        )

