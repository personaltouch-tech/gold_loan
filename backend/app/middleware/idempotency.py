import asyncio
import hashlib
import threading
import time
from typing import Dict, List, Optional, Tuple


class IdempotencyMiddleware:
    """
    Pure ASGI middleware that deduplicates identical concurrent or rapid-fire
    mutating HTTP requests (POST, PUT, PATCH, DELETE).

    - Requests sharing the same `X-Idempotency-Key` header are deduplicated for 120s.
    - Identical (method + path + query + body) mutations without a new key (or from
      stale clients) are deduplicated while in-flight and for a 2.5s cooldown window.
    - Only 2xx responses are cached; 4xx/5xx responses are never cached so users can retry.
    """

    MUTATING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
    EXPLICIT_TTL_SECONDS = 120.0
    FINGERPRINT_TTL_SECONDS = 2.5
    MAX_CACHE_ENTRIES = 1000

    def __init__(self, app):
        self.app = app
        self._lock = threading.Lock()
        # key -> (loop, asyncio.Event, threading.Event)
        self._in_flight: Dict[str, Tuple[asyncio.AbstractEventLoop, asyncio.Event, threading.Event]] = {}
        # key -> (status_code, headers, body_bytes, expires_at)
        self._completed: Dict[str, Tuple[int, List[Tuple[bytes, bytes]], bytes, float]] = {}

    def _prune_expired_locked(self, now: float) -> None:
        if len(self._completed) < 128:
            return
        expired = [k for k, (_, _, _, exp) in self._completed.items() if now >= exp]
        for k in expired:
            self._completed.pop(k, None)
        if len(self._completed) > self.MAX_CACHE_ENTRIES:
            oldest = sorted(self._completed.items(), key=lambda item: item[1][3])
            for k, _ in oldest[: len(self._completed) - self.MAX_CACHE_ENTRIES]:
                self._completed.pop(k, None)

    def _lookup_completed_locked(self, keys: List[str], now: float):
        for key in keys:
            entry = self._completed.get(key)
            if entry is not None:
                if now < entry[3]:
                    return entry
                self._completed.pop(key, None)
        return None

    async def _send_cached(self, send, status_code: int, headers: List[Tuple[bytes, bytes]], body: bytes):
        # Strip stale content-length so downstream ASGI server/GZip recomputes safely if modified
        filtered_headers = [(k, v) for k, v in headers if k.lower() != b"content-length"]
        filtered_headers.append((b"content-length", str(len(body)).encode("ascii")))
        filtered_headers.append((b"x-idempotent-replay", b"true"))
        await send({
            "type": "http.response.start",
            "status": status_code,
            "headers": filtered_headers,
        })
        await send({
            "type": "http.response.body",
            "body": body,
            "more_body": False,
        })

    async def __call__(self, scope, receive, send):
        if scope.get("type") != "http" or scope.get("method") not in self.MUTATING_METHODS:
            await self.app(scope, receive, send)
            return

        # Consume full request body so we can fingerprint and replay it safely
        body_chunks: List[bytes] = []
        more_body = True
        while more_body:
            message = await receive()
            msg_type = message.get("type")
            if msg_type == "http.request":
                body_chunks.append(message.get("body", b""))
                more_body = message.get("more_body", False)
            else:
                more_body = False
        body = b"".join(body_chunks)

        method = scope.get("method", "POST")
        path = scope.get("path", "/")
        query = scope.get("query_string", b"").decode("latin1")
        req_target = f"{method}:{path}?{query}"

        idemp_key: Optional[str] = None
        for hk, hv in scope.get("headers") or []:
            if hk.lower() == b"x-idempotency-key":
                val = hv.decode("latin1").strip()
                if val:
                    idemp_key = val
                break

        body_hash = hashlib.sha256(body).hexdigest()
        fingerprint_key = f"fp:{req_target}:{body_hash}"
        lookup_keys: List[str] = []
        if idemp_key:
            explicit_key = f"idemp:{req_target}:{idemp_key}"
            lookup_keys.append(explicit_key)
        else:
            explicit_key = None
        lookup_keys.append(fingerprint_key)

        current_loop = asyncio.get_running_loop()
        leader_keys: List[str] = []
        leader_async_event: Optional[asyncio.Event] = None
        leader_thread_event: Optional[threading.Event] = None
        waiter_entry = None

        with self._lock:
            now = time.monotonic()
            self._prune_expired_locked(now)

            cached = self._lookup_completed_locked(lookup_keys, now)
            if cached is not None:
                status_code, resp_headers, resp_body, _ = cached
                cached_hit = (status_code, resp_headers, resp_body)
            else:
                cached_hit = None
                for key in lookup_keys:
                    if key in self._in_flight:
                        waiter_entry = self._in_flight[key]
                        break
                if waiter_entry is None:
                    leader_async_event = asyncio.Event()
                    leader_thread_event = threading.Event()
                    leader_keys = list(lookup_keys)
                    for key in leader_keys:
                        self._in_flight[key] = (current_loop, leader_async_event, leader_thread_event)

        if cached_hit is not None:
            await self._send_cached(send, cached_hit[0], cached_hit[1], cached_hit[2])
            return

        if waiter_entry is not None:
            owner_loop, async_ev, thread_ev = waiter_entry
            if owner_loop is current_loop:
                await async_ev.wait()
            else:
                await current_loop.run_in_executor(None, thread_ev.wait)

            with self._lock:
                cached = self._lookup_completed_locked(lookup_keys, time.monotonic())
            if cached is not None:
                await self._send_cached(send, cached[0], cached[1], cached[2])
                return

        # This request is either the leader OR the leader failed without caching -> execute downstream
        body_sent = False

        async def replay_receive():
            nonlocal body_sent
            if not body_sent:
                body_sent = True
                return {"type": "http.request", "body": body, "more_body": False}
            return await receive()

        captured_status: Optional[int] = None
        captured_headers: List[Tuple[bytes, bytes]] = []
        captured_body_chunks: List[bytes] = []
        is_streaming_large = False

        async def capturing_send(message):
            nonlocal captured_status, captured_headers, is_streaming_large
            msg_type = message.get("type")
            if msg_type == "http.response.start":
                captured_status = message.get("status", 200)
                captured_headers = list(message.get("headers") or [])
            elif msg_type == "http.response.body":
                if not is_streaming_large:
                    chunk = message.get("body", b"")
                    if len(captured_body_chunks) > 0 and sum(len(c) for c in captured_body_chunks) + len(chunk) > 2 * 1024 * 1024:
                        is_streaming_large = True
                        captured_body_chunks.clear()
                    else:
                        captured_body_chunks.append(chunk)
            await send(message)

        try:
            await self.app(scope, replay_receive, capturing_send)
            if (
                leader_keys
                and captured_status is not None
                and 200 <= captured_status < 300
                and not is_streaming_large
            ):
                full_resp_body = b"".join(captured_body_chunks)
                with self._lock:
                    now_done = time.monotonic()
                    if explicit_key:
                        self._completed[explicit_key] = (
                            captured_status,
                            captured_headers,
                            full_resp_body,
                            now_done + self.EXPLICIT_TTL_SECONDS,
                        )
                    self._completed[fingerprint_key] = (
                        captured_status,
                        captured_headers,
                        full_resp_body,
                        now_done + self.FINGERPRINT_TTL_SECONDS,
                    )
        finally:
            if leader_keys:
                with self._lock:
                    for key in leader_keys:
                        self._in_flight.pop(key, None)
                if leader_thread_event is not None:
                    leader_thread_event.set()
                if leader_async_event is not None:
                    leader_async_event.set()
