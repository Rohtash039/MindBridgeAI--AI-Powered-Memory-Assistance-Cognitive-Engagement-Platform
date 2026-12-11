"""PIN brute-force lockout and API request rate limiting."""

import time
from collections import defaultdict, deque


class PinLockoutManager:
    """Tracks failed PIN login attempts and enforces temporary lockouts."""

    def __init__(self, max_attempts: int = 5, lockout_seconds: int = 300) -> None:
        self.max_attempts = max_attempts
        self.lockout_seconds = lockout_seconds
        self._failures: dict[str, int] = defaultdict(int)
        self._locked_until: dict[str, float] = {}

    def is_locked(self, key: str) -> tuple[bool, int]:
        now = time.monotonic()
        until = self._locked_until.get(key)
        if until is None:
            return False, 0
        if now >= until:
            self._locked_until.pop(key, None)
            self._failures.pop(key, None)
            return False, 0
        return True, max(1, int(until - now))

    def record_failure(self, key: str) -> tuple[bool, int]:
        self._failures[key] += 1
        if self._failures[key] >= self.max_attempts:
            self._locked_until[key] = time.monotonic() + self.lockout_seconds
            return True, self.lockout_seconds
        return False, max(0, self.max_attempts - self._failures[key])

    def reset(self, key: str) -> None:
        self._failures.pop(key, None)
        self._locked_until.pop(key, None)

    def reset_prefix(self, prefix: str) -> None:
        for key in [k for k in self._failures if k.startswith(prefix)]:
            self._failures.pop(key, None)
        for key in [k for k in self._locked_until if k.startswith(prefix)]:
            self._locked_until.pop(key, None)


class SlidingWindowRateLimiter:
    """In-memory per-key sliding window rate limiter."""

    def __init__(self, max_requests: int = 120, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._events: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        bucket = self._events[key]
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            return False
        bucket.append(now)
        return True
