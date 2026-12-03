# Update and delete documents

An index adds and searches, and has no method to delete. A changed file is handled where the vectors live: in Postgres with a query, in memory by building the index again.

## In Postgres

`PgVectorStore` keeps every chunk as a row of `freyja_vectors`, with its collection and its metadata as `jsonb`. Give every chunk a `source`, as [Load documents into an index](load-documents.md) does, and a file's chunks are one `DELETE` away.

```rust
use freyja::{Document, Index};
use serde_json::json;
use sqlx::PgPool;

/// Replaces every chunk of `source` with `chunks`.
async fn replace(
    pool: &PgPool,
    index: &Index,
    collection: &str,
    source: &str,
    chunks: Vec<String>,
) -> Result<(), Box<dyn std::error::Error>> {
    sqlx::query("DELETE FROM freyja_vectors WHERE collection = $1 AND metadata->>'source' = $2")
        .bind(collection)
        .bind(source)
        .execute(pool)
        .await?;
    index
        .add(chunks.into_iter().map(|text| Document::new(text).metadata(json!({"source": source}))))
        .await?;
    Ok(())
}
```

Deleting a file is the first half: the `DELETE` alone. The collection is the name given to `PgVectorStore::new`.

Between the delete and the add, a search does not find the file. For a whole rebuild with no such gap, build into a new collection, switch to it, then clear the old one:

```rust
use freyja_sqlx::PgVectorStore;

let next = Index::with_store(client.clone(), "text-embedding-3-small", PgVectorStore::new(pool.clone(), "handbook-v2"));
load(&next, Path::new("docs")).await?;
// Build agents from `next` from here on, then:
PgVectorStore::new(pool.clone(), "handbook").clear().await?;
```

## In memory

`InMemoryVectors` keeps nothing between runs, so the index is built at start from the files on disk, and a change takes effect at the next start. To pick one up without restarting, build a new index and build the agent again from it. An agent's search tool keeps the index it was given, so swapping the index alone does not reach it.

## Re-embedding costs

Every replaced chunk is embedded again, and embedding is billed. Replace only the files that changed, which is what keying on `source` makes possible. A file's modification time, or a hash of its text kept in the metadata, tells you which ones those are.
