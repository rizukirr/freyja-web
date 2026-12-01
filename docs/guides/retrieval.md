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

## Saving an index

An index lives in memory and is empty again after a restart. To avoid paying to embed everything again, embed the texts yourself with `Client::embed`, save each text with its vector, and load them back with `insert`, which embeds nothing:

```rust
let index = Index::new(embedder, "text-embedding-3-small");
for (text, vector) in saved {
    index.insert(text, vector);
}
```

`search_vector` searches with a vector you already have, for a query embedded elsewhere with the same model.

## Shorter vectors

`dimensions(n)` embeds every text and query at `n` numbers. Set it before adding anything, since vectors of different lengths do not compare.

```rust
let index = Index::new(embedder, "gemini-embedding-001").dimensions(256);
```

## Scale

`search` compares the query with every text. That is quick for thousands of texts and slow for millions. For a larger collection, keep the vectors in a vector database and give the agent a tool of your own that queries it. `Hit::new(text, score)` turns the database's results into the same `Hit`s an `Index` returns. See [Tool calling](../reference/tools.md).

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
