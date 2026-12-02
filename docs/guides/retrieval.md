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

Each `Hit` holds the `text` as it was added and a `score`, the cosine similarity to the query, where `1.0` means the same direction.

`add` sends texts 100 to a request, which Gemini requires, and returns the input tokens the provider reports. If a request fails, the texts from the requests before it stay in the index.

Split long documents before adding them. One embedding covers one text, so a page about refunds, shipping and support hours matches all three questions weakly. A paragraph each matches one strongly.

## Giving the search to an agent

`into_tool(name, description, k)` turns the index into a tool. The model calls it with a `query` and reads back the `k` closest texts, numbered.

```rust
use freyja::Agent;

let agent = Agent::new(Client::from_env(EndpointPreset::Anthropic)?)
    .system("Answer from the help docs. Search them before answering.")
    .tool(index.clone().into_tool("search_docs", "Searches the help docs", 3));

let run = agent.ask("Do you ship to Canada?").await?;
```

The model decides when to search and what to search for, so it can rephrase the question or search twice. A system prompt that says to search first makes it more reliable.

The index and the tool share their texts, so texts added after `into_tool` are searched too. The tokens spent embedding each query count in the run's `usage`, and are charged to a [`Budget`](observability.md#a-budget-for-a-whole-request) or a [`Cost`](observability.md#computing-cost) in the context.

The example chats with Claude and embeds with OpenAI. The two never need to match, but the index must embed every text and every query with the same model, since vectors from different models do not compare.

## Keeping an index across restarts

`Index::new` keeps its vectors in memory, so the index is empty again after a restart. `Index::with_store` keeps them in a `VectorStore` instead, and starts from whatever the store already holds, so a later process searches without paying to embed again.

The `freyja-sqlx` crate's `PgVectorStore` keeps them in Postgres with the pgvector extension, 0.8 or later:

```toml
[dependencies]
freyja-sqlx = { version = "0.7", features = ["pgvector"] }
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

A collection must be searched with the model that filled it. The store does not record the model, so name a collection after its model, or keep one model per database.

For another vector database, implement `VectorStore`. See [Vector store](../extending/vector-store.md).

`insert` keeps a text with a vector you made earlier, and embeds nothing. `search_vector` searches with a vector you already have, for a query embedded elsewhere with the same model. Both reach the store, so they are async, like `len` and `is_empty`.

## Shorter vectors

`dimensions(n)` embeds every text and query at `n` numbers. Set it before adding anything, since vectors of different lengths do not compare.

```rust
let index = Index::new(embedder, "gemini-embedding-001").dimensions(256);
```

## Scale

In memory, `search` compares the query with every text. That is quick for thousands of texts and slow for millions. `PgVectorStore` searches through an HNSW index instead, which stays quick at millions. A search that needs filters or a keyword search mixed in is a tool of your own, and `Hit::new(text, score)` turns its results into the same `Hit`s an `Index` returns. See [Tool calling](../reference/tools.md).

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
