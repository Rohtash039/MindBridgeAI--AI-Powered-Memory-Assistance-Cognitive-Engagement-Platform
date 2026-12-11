"""Database client supporting PyMongo AsyncMongoClient and local dev in-memory fallback."""

from __future__ import annotations

import copy
from dataclasses import dataclass
from typing import Any

from bson import ObjectId
from pymongo import AsyncMongoClient

from app.core.config import Settings
from app.core.logging import get_logger
from app.models.collections import ALL_COLLECTIONS

logger = get_logger(__name__)


@dataclass
class _InsertResult:
    inserted_id: ObjectId


@dataclass
class _UpdateResult:
    matched_count: int
    modified_count: int


@dataclass
class _DeleteResult:
    deleted_count: int


def _match_filter(doc: dict[str, Any], filt: dict[str, Any] | None) -> bool:
    if not filt:
        return True
    for key, cond in filt.items():
        if key == "$and":
            if not all(_match_filter(doc, sub) for sub in cond):
                return False
            continue
        if key == "$or":
            if not any(_match_filter(doc, sub) for sub in cond):
                return False
            continue
        val = _get_nested(doc, key)
        if isinstance(cond, dict):
            for op, expected in cond.items():
                if op == "$eq" and val != expected:
                    return False
                elif op == "$ne" and val == expected:
                    return False
                elif op == "$in":
                    if isinstance(val, list):
                        if not any(item in expected for item in val):
                            return False
                    elif val not in expected:
                        return False
                elif op == "$gte" and (val is None or val < expected):
                    return False
                elif op == "$gt" and (val is None or val <= expected):
                    return False
                elif op == "$lte" and (val is None or val > expected):
                    return False
                elif op == "$lt" and (val is None or val >= expected):
                    return False
        else:
            if isinstance(val, list):
                if cond not in val:
                    return False
            elif val != cond:
                return False
    return True


def _get_nested(doc: dict[str, Any], dotted_key: str) -> Any:
    cur: Any = doc
    for part in dotted_key.split("."):
        if isinstance(cur, dict) and part in cur:
            cur = cur[part]
        else:
            return None
    return cur


def _set_nested(doc: dict[str, Any], dotted_key: str, value: Any) -> None:
    parts = dotted_key.split(".")
    cur = doc
    for part in parts[:-1]:
        if part not in cur or not isinstance(cur[part], dict):
            cur[part] = {}
        cur = cur[part]
    cur[parts[-1]] = value


class InMemoryAsyncCursor:
    """Async cursor mimicking PyMongo AsyncCursor chainable methods."""

    def __init__(self, docs: list[dict[str, Any]]) -> None:
        self._docs = docs
        self._sort_spec: list[tuple[str, int]] = []
        self._skip = 0
        self._limit: int | None = None

    def sort(self, key_or_list: str | list[tuple[str, int]], direction: int = 1):
        if isinstance(key_or_list, str):
            self._sort_spec = [(key_or_list, direction)]
        else:
            self._sort_spec = list(key_or_list)
        return self

    def skip(self, count: int):
        self._skip = max(0, count)
        return self

    def limit(self, count: int):
        self._limit = max(0, count)
        return self

    async def to_list(self, length: int | None = None) -> list[dict[str, Any]]:
        items = [copy.deepcopy(d) for d in self._docs]
        for key, direction in reversed(self._sort_spec):
            items.sort(
                key=lambda d: (
                    _get_nested(d, key) is None,
                    str(_get_nested(d, key) or ""),
                ),
                reverse=(direction < 0),
            )
        if self._skip:
            items = items[self._skip :]
        effective_limit = self._limit if self._limit is not None else length
        if effective_limit is not None:
            items = items[:effective_limit]
        return items


class InMemoryAsyncCollection:
    """In-memory collection supporting PyMongo async CRUD & basic aggregation."""

    def __init__(self, name: str) -> None:
        self.name = name
        self._docs: list[dict[str, Any]] = []
        self._indexes: list[Any] = []

    async def create_index(self, keys: Any, **kwargs: Any) -> str:
        name = kwargs.get("name") or str(keys)
        self._indexes.append((keys, kwargs))
        return name

    async def find_one(
        self, filt: dict[str, Any] | None = None, projection: dict[str, Any] | None = None
    ) -> dict[str, Any] | None:
        for doc in self._docs:
            if _match_filter(doc, filt):
                return copy.deepcopy(doc)
        return None

    def find(
        self, filt: dict[str, Any] | None = None, projection: dict[str, Any] | None = None
    ) -> InMemoryAsyncCursor:
        matched = [doc for doc in self._docs if _match_filter(doc, filt)]
        return InMemoryAsyncCursor(matched)

    async def insert_one(self, doc: dict[str, Any]) -> _InsertResult:
        stored = copy.deepcopy(doc)
        if "_id" not in stored or stored["_id"] is None:
            stored["_id"] = ObjectId()
        self._docs.append(stored)
        return _InsertResult(inserted_id=stored["_id"])

    async def update_one(
        self, filt: dict[str, Any], update: dict[str, Any], upsert: bool = False
    ) -> _UpdateResult:
        for doc in self._docs:
            if _match_filter(doc, filt):
                if "$set" in update:
                    for k, v in update["$set"].items():
                        _set_nested(doc, k, copy.deepcopy(v))
                if "$inc" in update:
                    for k, v in update["$inc"].items():
                        cur = _get_nested(doc, k) or 0
                        _set_nested(doc, k, cur + v)
                if "$push" in update:
                    for k, v in update["$push"].items():
                        cur = _get_nested(doc, k)
                        if not isinstance(cur, list):
                            cur = []
                            _set_nested(doc, k, cur)
                        cur.append(copy.deepcopy(v))
                return _UpdateResult(matched_count=1, modified_count=1)
        if upsert:
            new_doc = copy.deepcopy(filt)
            if "$set" in update:
                for k, v in update["$set"].items():
                    _set_nested(new_doc, k, copy.deepcopy(v))
            await self.insert_one(new_doc)
            return _UpdateResult(matched_count=0, modified_count=1)
        return _UpdateResult(matched_count=0, modified_count=0)

    async def delete_one(self, filt: dict[str, Any]) -> _DeleteResult:
        for idx, doc in enumerate(self._docs):
            if _match_filter(doc, filt):
                self._docs.pop(idx)
                return _DeleteResult(deleted_count=1)
        return _DeleteResult(deleted_count=0)

    async def delete_many(self, filt: dict[str, Any]) -> _DeleteResult:
        before = len(self._docs)
        self._docs = [d for d in self._docs if not _match_filter(d, filt)]
        return _DeleteResult(deleted_count=before - len(self._docs))

    async def count_documents(self, filt: dict[str, Any] | None = None) -> int:
        return sum(1 for d in self._docs if _match_filter(d, filt))

    async def aggregate(self, pipeline: list[dict[str, Any]]) -> InMemoryAsyncCursor:
        docs = [copy.deepcopy(d) for d in self._docs]
        for stage in pipeline:
            if "$match" in stage:
                docs = [d for d in docs if _match_filter(d, stage["$match"])]
            elif "$sort" in stage:
                for key, direction in reversed(list(stage["$sort"].items())):
                    docs.sort(
                        key=lambda d: (
                            _get_nested(d, key) is None,
                            str(_get_nested(d, key) or ""),
                        ),
                        reverse=(direction < 0),
                    )
            elif "$limit" in stage:
                docs = docs[: stage["$limit"]]
        return InMemoryAsyncCursor(docs)


class InMemoryAsyncDatabase:
    """In-memory database mirroring PyMongo AsyncDatabase subscripting."""

    def __init__(self, name: str) -> None:
        self.name = name
        self._collections: dict[str, InMemoryAsyncCollection] = {
            col: InMemoryAsyncCollection(col) for col in ALL_COLLECTIONS
        }

    def __getitem__(self, name: str) -> InMemoryAsyncCollection:
        if name not in self._collections:
            self._collections[name] = InMemoryAsyncCollection(name)
        return self._collections[name]

    def get_collection(self, name: str) -> InMemoryAsyncCollection:
        return self[name]


class DatabaseManager:
    """Manages PyMongo AsyncMongoClient lifecycle or local in-memory dev fallback."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.client: AsyncMongoClient | None = None
        self.db: Any = None
        self.mode: str = "uninitialized"

    async def connect(self) -> None:
        if self.settings.is_mongodb_configured:
            self.client = AsyncMongoClient(self.settings.mongodb_uri)
            await self.client.admin.command("ping")
            self.db = self.client[self.settings.mongodb_db_name]
            self.mode = "mongodb_atlas_async"
            logger.info("Connected to MongoDB via PyMongo AsyncMongoClient.")
        else:
            self.client = None
            self.db = InMemoryAsyncDatabase(self.settings.mongodb_db_name)
            self.mode = "local_dev_in_memory"
            logger.warning(
                "MONGODB_URI not configured; running in local in-memory development mode."
            )

    async def close(self) -> None:
        if self.client is not None:
            await self.client.close()
            self.client = None
        self.db = None
        self.mode = "closed"
