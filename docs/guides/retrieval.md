---
title: Retrieval and RAG in Rust
sidebar_label: Retrieval
description: "Give an agent facts it was never trained on: add texts to an Index, then search by meaning, by words, or both together with hybrid search."
---

# Retrieval

Retrieval gives an agent facts it was never trained on, such as your help docs or a customer's order history. You add the texts to an `Index` once. When a question comes in, the index finds the texts closest to it in meaning, and the agent answers from those. It is built on [embeddings](embeddings.md).

## An index

`Index::new` takes an embedder and an embedding model. `add` embeds the texts and keeps them, and `search` returns the `k` closest to a query, closest first.

```rust
use freyja::{Client, EndpointPreset, Index};

let embedder = Client::from_env(EndpointPreset::OpenAi)?;
let index = Index::new(embedder, "text-embedding-3-small");

index.add([
    "Refunds take five business days.",
    "We ship to the EU and the US.",
    "Support is open 9 to 5 on weekdays.",
]).await?;

for hit in index.search("how long until I get my money back?", 2).await? {
    println!("{:.2} {}", hit.score, hit.text);
}
```

Each `Hit` holds the `text` as it was added, its `metadata`, and a `score`, the cosine similarity to the query, where `1.0` means the same direction.

`add` sends texts 100 to a request, which Gemini requires, and returns the input tokens the provider reports. If a request fails, the texts from the requests before it stay in the index.

## Splitting documents

Split long documents before adding them. One embedding covers one text, so a page about refunds, shipping and support hours matches all three questions weakly. A paragraph each matches one strongly.

Freyja has no splitter of its own, because `add` takes any iterator of strings and any splitter plugs in. The [`text-splitter`](https://crates.io/crates/text-splitter) crate is a good one. It splits at the largest boundary that fits, paragraphs before sentences before words, and its Markdown and code modes keep headings and functions whole. It is a separate crate, so add it yourself:

```toml
text-splitter = { version = "0.33", features = ["markdown"] }
```

```rust
use text_splitter::MarkdownSplitter;

let handbook = std::fs::read_to_string("handbook.md")?;
index.add(MarkdownSplitter::new(1000).chunks(&handbook)).await?;
```

`1000` is the most characters in a chunk. A few hundred to a couple of thousand characters suits most embedding models.

## Metadata

A chunk on its own does not say where it came from. A `Document` carries a text and metadata, a JSON value kept with the text and returned with every hit for it. The metadata is never embedded, so it does not change what a search finds.

```rust
use freyja::Document;
use serde_json::json;

let splitter = MarkdownSplitter::new(1000);
let chunks = splitter.chunks(&handbook);
index
    .add(chunks.map(|text| Document::new(text).metadata(json!({"source": "handbook.md"}))))
    .await?;

let hits = index.search("how long do refunds take?", 3).await?;
println!("{} (from {})", hits[0].text, hits[0].metadata["source"]);
```

Plain strings and `Document`s mix freely, and a plain string gets an empty object. Put whatever your app needs to act on a hit in the metadata: a file name, a URL to link to, a page number, a document id to find its chunks again.

## Deleting

`delete` deletes every text whose metadata matches a filter, and returns how many it deleted. Each top-level key of the filter must hold an equal value, so `{"source": "handbook.md"}` deletes every chunk of that file, and a second key narrows it further.

```rust
use serde_json::json;

let deleted = index.delete(&json!({"source": "handbook.md"})).await?;
println!("deleted {deleted} chunks");
```

A filter that is not an object with at least one key is an error and deletes nothing. `InMemoryVectors`, `SqliteVectorStore` and `PgVectorStore` can delete, and a store of your own returns an error until it implements `delete`. To replace a changed file, see [Update and delete documents](../recipes/update-documents.md).

## Searching some of the texts

`search_filtered` searches only the texts whose metadata matches a filter, matched the way `delete` matches. One index can then hold every user's documents, and each search stays inside one user's.

```rust
use serde_json::json;

let hits = index
    .search_filtered("how long do refunds take?", 3, &json!({"user": "ana"}))
    .await?;
```

`InMemoryVectors`, `SqliteVectorStore` and `PgVectorStore` can filter, and a store of your own returns an error until it implements `search_filtered`. In Postgres the HNSW index keeps scanning until it finds `k` matching texts, up to pgvector's `hnsw.max_scan_tuples` of 20,000 by default, so a filter that matches very few of many texts can come back short.

## Searching by words too

A search by meaning misses what it has no sense of, such as an error code, a product name or an id, and a search by words misses a paraphrase. `search_hybrid` runs both and merges them:

```rust
let hits = index.search_hybrid("what does E1042 mean?", 3).await?;
```

The keyword search runs while the query is embedded, so it adds no wait for the embedding request. Each search looks at the best `4 * k` texts, at least 20, and reciprocal rank fusion merges them by position: a text scores `1 / (61 + rank)` in each list it appears in, summed. A text high in both comes first, and a text only one of them finds can still make the `k`. So a hit's score ranks the hits of one search, and is not a cosine similarity. `search_hybrid_filtered` takes a filter, the way `search_filtered` does.

A text matches the words when it holds any word of the query, in any case, as `freyja::keywords` splits them. There is no stemming, so `refunds` does not find `refund`, and a word as common as `the` still counts a little. The stores rank words their own way:

| Store | Keyword search |
|---|---|
| `InMemoryVectors` | BM25, over a word index built by the first keyword search and kept up to date after, so a store never searched by words spends nothing on it |
| `SqliteVectorStore` | FTS5's BM25, through a full-text index `migrate` creates and keeps in sync |
| `PgVectorStore` | `ts_rank`, through a GIN index on a stored column of each text's words, in Postgres's `simple` configuration |

`into_tool(...).hybrid()` gives an agent the same search:

```rust
let tool = index.clone().into_tool("search_docs", "Searches the help docs", 3).hybrid();
```

## Giving the search to an agent

`into_tool(name, description, k)` turns the index into a tool. The model calls it with a `query` and reads back the `k` closest texts, numbered, each followed by its metadata, so it can cite a source:

```text
1. Refunds are paid within five days.
   page: 4
   source: handbook.md
```

Keys come in alphabetical order, the same from every store. The model sees every key, so keep values it should not read, such as internal ids, out of the metadata of a searched index.

```rust
use freyja::Agent;

let agent = Agent::new(Client::from_env(EndpointPreset::Anthropic)?)
    .system("Answer from the help docs. Search them before answering.")
    .tool(index.clone().into_tool("search_docs", "Searches the help docs", 3));

let run = agent.ask("Do you ship to Canada?").await?;
```

The model decides when to search and what to search for, so it can rephrase the question or search twice. A system prompt that says to search first makes it more reliable.

`filter` on the tool searches only matching texts. The model never sees the filter and cannot change it, so it keeps an agent inside one user's documents:

```rust
let tool = index
    .clone()
    .into_tool("search_notes", "Searches this user's notes", 3)
    .filter(json!({"user": user_id}));
```

The index and the tool share their texts, so texts added after `into_tool` are searched too. The tokens spent embedding each query count in the run's `usage`, and are charged to a [`Budget`](cost.md#a-budget-for-a-whole-request) or a [`Cost`](cost.md#computing-cost) in the context.

The example chats with Claude and embeds with OpenAI. The two never need to match, but the index must embed every text and every query with the same model, since vectors from different models do not compare.

## Keeping an index across restarts

`Index::new` keeps its vectors in memory, so the index is empty again after a restart. `Index::with_store` keeps them in a `VectorStore` instead, and starts from whatever the store already holds, so a later process searches without paying to embed again.

### In SQLite

The `freyja-sqlx` crate's `SqliteVectorStore` keeps them in a SQLite file, with no server and no extension to install:

```toml
[dependencies]
freyja-sqlx = { version = "0.9", features = ["sqlite"] }
sqlx = { version = "0.9", features = ["runtime-tokio"] }
```

```rust
use freyja_sqlx::SqliteVectorStore;

let pool = sqlx::SqlitePool::connect("sqlite://app.db?mode=rwc").await?;
SqliteVectorStore::migrate(&pool).await?;

let store = SqliteVectorStore::new(pool.clone(), "help-pages");
let index = Index::with_store(embedder, "text-embedding-3-small", store);
if index.is_empty().await? {
    index.add(pages).await?;
}
```

`migrate` creates one `freyja_vectors` table if it is missing, and is safe to run on every start. Collections share the table, told apart by the name given to `new`, and `clear` deletes one collection. Each vector is stored as a blob of 4-byte floats, so the table takes vectors of any size.

A search reads every vector of the collection and scores it in Rust, a page of rows at a time, so it is quick up to tens of thousands of texts. Filters match the way `InMemoryVectors` matches, so `2` and `2.0` are different values. The same database can hold the conversations of a `SqliteStorage`.

### In Postgres

The `freyja-sqlx` crate's `PgVectorStore` keeps them in Postgres with the pgvector extension, 0.8 or later, and searches through an HNSW index, which stays quick at millions of texts:

```toml
[dependencies]
freyja-sqlx = { version = "0.9", features = ["pgvector"] }
sqlx = { version = "0.9", features = ["runtime-tokio"] }
```

```rust
use freyja_sqlx::PgVectorStore;

let pool = sqlx::PgPool::connect(&database_url).await?;
PgVectorStore::migrate(&pool, 1536).await?;

let store = PgVectorStore::new(pool.clone(), "help-pages");
let index = Index::with_store(embedder, "text-embedding-3-small", store);
if index.is_empty().await? {
    index.add(pages).await?;
}
```

`migrate` enables the extension, and creates one `freyja_vectors` table with an HNSW index for vectors of the size it is given, the 1536 numbers `text-embedding-3-small` returns here, or the `dimensions` you set. It refuses a table made earlier for another size, since the index holds one size only. Collections share the table, told apart by the name given to `new`, and a search returns `k` texts of its own collection however many others there are. `clear` deletes one collection.

### Either way

A collection must be searched with the model that filled it. The store does not record the model, so name a collection after its model, or keep one model per database.

For another vector database, implement `VectorStore`. See [Vector store](../extending/vector-store.md).

`insert` keeps a text with a vector you made earlier, and embeds nothing. `search_vector` searches with a vector you already have, for a query embedded elsewhere with the same model. Both reach the store, so they are async, like `len` and `is_empty`.

## Shorter vectors

`dimensions(n)` embeds every text and query at `n` numbers. Set it before adding anything, since vectors of different lengths do not compare.

```rust
let index = Index::new(embedder, "gemini-embedding-001").dimensions(256);
```

In memory, `InMemoryVectors::quantized()` keeps each number in one byte instead of four, so a store of small chunks takes about a third of the memory. Each vector is scaled so its largest number becomes 127 and rounded, so a score is within about 0.01 of the exact one, and two texts that score almost the same may swap places:

```rust
use freyja::InMemoryVectors;

let index = Index::with_store(embedder, "gemini-embedding-001", InMemoryVectors::quantized());
```

## Scale

In memory, `search` compares the query with every text. That is quick for thousands of texts and slow for millions. `SqliteVectorStore` does the same over the rows of a collection, quick up to tens of thousands. A keyword search goes through each store's word index, so it stays quick in all three. `PgVectorStore` searches through an HNSW index instead, which stays quick at millions. A filter beyond equal values, such as a date range, is a tool of your own, and `Hit::new(text, score)` turns its results into the same `Hit`s an `Index` returns. See [Tool calling](../reference/tools.md).

## Testing

`Embedder` is the trait `Client` implements for embeddings. Implement it for a test double, and an index runs without a network. Build its answer with `Embeddings::new`.

```rust
use freyja::{EmbedFuture, EmbedRequest, Embedder, Embeddings};

struct Fixed;

impl Embedder for Fixed {
    fn embed<'a>(&'a self, request: &'a EmbedRequest) -> EmbedFuture<'a> {
        Box::pin(async move {
            Ok(Embeddings::new(vec![vec![1.0, 0.0]; request.inputs.len()], None))
        })
    }
}

let index = Index::new(Fixed, "test");
```

## See also

- [Embeddings](embeddings.md), for `Client::embed` and `cosine_similarity`
- [Testing](testing.md), for scripting the agent's model
- [Vector store](../extending/vector-store.md), for keeping vectors in another database
