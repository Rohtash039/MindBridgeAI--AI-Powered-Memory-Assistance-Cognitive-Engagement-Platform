# MindBridge AI — RAG Pipeline & Vector Index

## 1. End-to-End Retrieval-Augmented Generation Flow

```mermaid
flowchart LR
    M["Patient / Caregiver Submits Memory<br/>(status = Pending)"] --> R["Caregiver Review"]
    R -->|"Rejected"| X["Excluded & Vector Cleared"]
    R -->|"Approved & Verified"| N["Text Normalization<br/>(normalize_memory_text)"]
    N --> C["Overlapping Chunking<br/>(chunk_memory_text)"]
    C --> E["Gemini Embedding 001<br/>(RETRIEVAL_DOCUMENT, 768d)"]
    E --> IDX["Store Chunks + Mean Vector<br/>status = Indexed"]
    Q["Patient Query"] --> QE["Query Embedding<br/>(RETRIEVAL_QUERY, 768d)"]
    QE --> VS["MongoDB Atlas $vectorSearch<br/>Pre-filter: patient_id + approved + verified"]
    VS --> TH["Similarity Threshold & Deduplication"]
    TH -->|"Matches Found"| CTX["Grounded Context Construction"]
    CTX --> LLM["Gemini 2.5 Flash -> Grounded Reply + Sources"]
    TH -->|"No Match"| FB["Explicit Refusal:<br/>'I don't have verified information...'"]
```

## 2. Embedding Dimensions Verification

Inspected directly in `langchain_google_genai.GoogleGenerativeAIEmbeddings`:
- Model: `models/gemini-embedding-001`
- Parameter: `output_dimensionality` (configured via `GEMINI_EMBEDDING_DIMENSIONS=768`, supporting `768`, `1536`, or native `3072`).
- Asymmetric task types: `RETRIEVAL_DOCUMENT` when indexing memory chunks; `RETRIEVAL_QUERY` when embedding user queries.
- `get_atlas_vector_index_definition()` reads `vector_store.embedding_provider.dimensions` dynamically so the index JSON always matches the configured embedding provider.

## 3. MongoDB Atlas Vector Search Index (`reminiscence_memory_vector_index`)

Create this Vector Search index on collection `reminiscence_memories`:

```json
{
  "name": "reminiscence_memory_vector_index",
  "type": "vectorSearch",
  "definition": {
    "fields": [
      {
        "type": "vector",
        "path": "embedding",
        "numDimensions": 768,
        "similarity": "cosine"
      },
      { "type": "filter", "path": "patient_id" },
      { "type": "filter", "path": "status" },
      { "type": "filter", "path": "is_verified_by_caregiver" },
      { "type": "filter", "path": "language" }
    ]
  }
}
```

> **Honest Fallback Notice:** When `MONGODB_URI` is not configured, `MongoAtlasVectorStore` runs in `local_dev_cosine_fallback` mode and explicitly reports `atlas_vector_search_active: false`.
