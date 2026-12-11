"""Text normalization, chunking, and grounded context construction for MindBridge AI RAG."""

from __future__ import annotations

import re
from dataclasses import dataclass

from app.vectorstore.base import VectorSearchResult


@dataclass(frozen=True)
class TextChunk:
    chunk_index: int
    text: str


def normalize_memory_text(
    title: str,
    description: str,
    category: str = "",
    related_people: list[str] | None = None,
    event_date: str | None = None,
) -> str:
    """Normalize whitespace and compose canonical text for memory chunking and indexing."""
    clean_title = re.sub(r"\s+", " ", title).strip()
    clean_desc = re.sub(r"\s+", " ", description).strip()
    clean_cat = re.sub(r"\s+", " ", category).strip()
    people = ", ".join(p.strip() for p in (related_people or []) if p.strip())

    lines = [f"Title: {clean_title}"]
    if clean_cat:
        lines.append(f"Category: {clean_cat}")
    if people:
        lines.append(f"Related People: {people}")
    if event_date and event_date.strip():
        lines.append(f"Event Date: {event_date.strip()}")
    lines.append(f"Memory Details: {clean_desc}")
    return "\n".join(lines)


def chunk_memory_text(
    normalized_text: str,
    chunk_size: int = 360,
    overlap: int = 60,
) -> list[TextChunk]:
    """Split normalized memory text into overlapping word-boundary chunks."""
    text = normalized_text.strip()
    if not text:
        return []
    if len(text) <= chunk_size:
        return [TextChunk(chunk_index=0, text=text)]

    chunks: list[TextChunk] = []
    start = 0
    idx = 0
    step = max(80, chunk_size - overlap)
    while start < len(text):
        end = min(len(text), start + chunk_size)
        if end < len(text):
            last_space = text.rfind(" ", start + 40, end)
            if last_space > start:
                end = last_space
        piece = text[start:end].strip()
        if piece:
            chunks.append(TextChunk(chunk_index=idx, text=piece))
            idx += 1
        if end >= len(text):
            break
        start = max(start + step, end - overlap)
    return chunks


def deduplicate_results(results: list[VectorSearchResult]) -> list[VectorSearchResult]:
    """Remove duplicate memory entries keeping the highest similarity score."""
    best_by_id: dict[str, VectorSearchResult] = {}
    for item in results:
        prev = best_by_id.get(item.memory_id)
        if prev is None or item.score > prev.score:
            best_by_id[item.memory_id] = item
    return sorted(best_by_id.values(), key=lambda r: r.score, reverse=True)


def construct_grounded_context(
    results: list[VectorSearchResult],
    max_chars: int = 2400,
) -> tuple[str, list[dict[str, object]]]:
    """Construct deduplicated, source-attributed context for grounded LLM generation."""
    deduped = deduplicate_results(results)
    blocks: list[str] = []
    sources: list[dict[str, object]] = []
    used_chars = 0

    for idx, r in enumerate(deduped, start=1):
        people = f" | Related people: {', '.join(r.related_people)}" if r.related_people else ""
        date_str = f" | Date: {r.event_date}" if r.event_date else ""
        block = (
            f"[Source {idx}] Title: {r.title} | Category: {r.category}"
            f"{date_str}{people}\nContent: {r.matched_chunk or r.description}"
        )
        if used_chars + len(block) > max_chars and blocks:
            break
        blocks.append(block)
        used_chars += len(block)
        sources.append(
            {
                "source_label": f"Source {idx}",
                "memory_id": r.memory_id,
                "title": r.title,
                "category": r.category,
                "score": r.score,
                "event_date": r.event_date,
                "is_synthetic_demo": r.is_synthetic_demo,
            }
        )
    return "\n\n".join(blocks), sources
