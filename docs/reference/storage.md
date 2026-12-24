---
title: Storage reference
sidebar_label: Storage
description: "Reference for Freyja storage: one backend holds one transcript, so an application with several conversations builds one Storage for each."
---

# Storage

`Storage` is where a conversation lives between calls to `Conversation::send`. One value is one conversation: a backend holds a single transcript, not a table of them, so an application juggling several conversations builds one `Storage` per conversation rather than asking a shared one to keep them apart.

## The three methods

```rust
pub trait Storage: Send {
    fn load(&mut self) -> StorageFuture<'_, Vec<Message>>;
    fn append(&mut self, messages: Vec<Message>) -> StorageFuture<'_, ()>;
    fn clear(&mut self) -> StorageFuture<'_, ()>;
}
```

The trait also has two defaulted methods, `state` and `set_state`, covered under [the state slot](#the-state-slot). A backend that does not keep state implements only these three.

Every method takes `&mut self`, not `&self`. A `Conversation` owns its backend outright, so nothing else can reach it while a call is in flight, and the borrow checker enforces that a conversation never has two `send` calls running at once. That exclusivity is also what removes the need for interior mutability: a backend holding a plain vector needs no lock and no `Mutex`, which is why `Vec<Message>` can implement this trait directly rather than wrapping itself in one.

`load` returns what to send this turn, not necessarily the whole conversation, since a backend is free to trim before handing anything back. `append` adds new turns to the end and is called with exactly the turns one run produced, never the whole transcript again. `clear` empties the conversation. All three are async and fallible, so a backend that talks to a database or a remote store fits the trait as it stands.

## `Vec<Message>` as the built-in backend

```rust
impl Storage for Vec<Message> {
    // load clones the vector, append extends it, clear empties it
}
```

A plain vector is a complete `Storage` implementation. It holds the conversation for as long as the value lives and loses it the moment the value drops, which is the right tradeoff for a short-lived process, a script, or a test, and the wrong one for anything that has to survive a restart, which is what `JsonlStorage` is for. `&mut T` and `Box<T>` also implement `Storage` by forwarding to the `T` underneath, so a caller can pass a borrowed vector they keep for themselves, or erase the backend behind `Box<dyn Storage>` when the concrete type is chosen at run time.

## Starting a conversation

```rust
let mut chat = agent.conversation(InMemoryStorage::new());
```

`Agent::conversation(storage)` is the only constructor, and it always takes the backend as an argument, so nothing chooses one for you. Pass `InMemoryStorage::new()` for a conversation held in this process, `JsonlStorage::open(path)?` for one held in a file, a borrowed vector, or a backend of your own. All return a `Conversation<S>` over whichever `Storage` you passed, and all are driven the same way from there.

```rust
let run = chat.send("what's the weather?").await?;
```

`Conversation::send` loads from storage, passes the whole transcript through the agent's [memory](../guides/memory.md) if one is set, repairs what the memory returns, appends the new turn and runs the tool-calling loop. Each step is written with `append` as it finishes, so one run calls `append` several times: your message with the model's first reply, then every later reply, and each turn's tool results. A run whose first model call fails records nothing, and one that fails later keeps its finished steps for [`resume`](../guides/long-running-agents.md#continue-after-a-failure). With `.context(&cx)` the run gets a per-run `Context`, and with `.stream(on_event)` every request is streamed to a callback. Both load, repair and store exactly as a plain `send` does.

![Conversation::send pipeline across Storage::load, Memory::recall with the State slot, Repair pass, Agent loop, and Storage::append](/img/diagrams/storage-conversation-flow.svg)

## Memory is separate

What reaches the model is the job of a `Memory`, set with `Agent::memory`, and where the conversation lives is the job of a `Storage`. The backend keeps every turn whichever memory is set, and any memory works with any backend. Windows, token budgets, summaries and writing your own memory are covered in the [Memory guide](../guides/memory.md). A memory keeps what it needs between sends in the state slot, described next.

## The state slot

`Storage` has two more methods, `state(key)` and `set_state(key, value)`, which hold `serde_json::Value`s for a `Memory`. Both are defaulted. The default `state` returns `None` and the default `set_state` discards the value, which is always correct, since a memory that finds no state rebuilds it. A backend that keeps state must return the latest value for a key and must remove all of it in `clear`. `State` is the handle a memory sees: reads come from a cache in the conversation first and fall back to `Storage::state`, and writes go to both.

## `JsonlStorage` keeps the conversation in a file

```rust
let mut chat = agent.conversation(JsonlStorage::open("chat.jsonl")?);
```

`JsonlStorage::open(path)` opens the conversation stored at `path`, creating the file if it does not exist, so a later process opening the same path continues where this one stopped. One file is one conversation, the same way one `Storage` value is. An application with several conversations picks a path per conversation, and one that builds the path from an id a client supplied validates the id first, because it becomes part of a path. On Unix a file `open` creates is readable and writable by its owner alone (mode 0600), and a file that already exists keeps the mode it has.

The whole transcript is read at `open` and held in an `InMemoryStorage`, and every `append` is written to the file before it is held. It is a pure store: windows and summaries belong to [`Agent::memory`](../guides/memory.md), and the state slot is written to the file too. The file keeps every turn, whatever memory is set.

```
{"header":{"version":1}}
{"message":{"role":"user","content":[{"Text":"What is 20 + 22?"}]}}
{"message":{"role":"assistant","content":[{"Text":"42."}]}}
{"state":{"key":"freyja.summary","value":{"covers":1,"text":"- The user asked for 20 + 22"}}}
```

The file is JSON Lines. The first line carries a format version, and a file written by a version this build does not know is refused at `open` instead of being misread. Each turn is one line. A state value is a `state` line of its own, written by `set_state`, and the last line for a key is the one a later `open` restores, so a process that reopens the conversation does not pay for a summary that was already made. `clear` empties the file along with the transcript and the state.

One `append` is one write, followed by a sync. A process killed inside that write leaves a final line with no newline after it, and `open` cuts that fragment off, so a crash loses at most the step being written. If the cut separates a tool call from its result, the repair pass drops the half that is left. A line that does not parse anywhere else in the file is corruption, and `open` returns an error for it. A state value that fails to write is ignored by `Summarize`, since the next process makes the summary again at the cost of one model call.

`open` returns a `StorageError`, not a `freyja::Error`, because no endpoint is involved. A `main` returning `Box<dyn std::error::Error + Send + Sync>` takes `?` on both.

Two limits are specific to a file. It is read and written with blocking `std::fs` calls, since Freyja has no runtime to hand them to, and each is one small write next to a model call that takes seconds. Nothing locks the file either, so two processes over one path race the way two conversations over one backend do.

## `freyja-sqlx` keeps it in Postgres, MySQL or SQLite

```toml
[dependencies]
freyja-sqlx = { version = "0.14", features = ["postgres"] }   # or "mysql", "sqlite"
sqlx = { version = "0.9", features = ["runtime-tokio"] }
```

```rust
use freyja_sqlx::PgStorage;

let pool = sqlx::PgPool::connect(&database_url).await?;
PgStorage::migrate(&pool).await?;

let storage = PgStorage::new(pool.clone(), "user-42/support");
let mut chat = agent.conversation(storage);
```

`freyja-sqlx` is a separate crate, so an application that keeps conversations elsewhere never compiles a database driver. It picks no async runtime: your own `sqlx` dependency does, with a feature such as `runtime-tokio`, and the two must share a major version, because a pool from another sqlx version is a different type. `freyja_sqlx::sqlx` re-exports the one it was built against. It needs Rust 1.94, because sqlx 0.9 does.

`migrate` creates two tables and an index if they are missing, and changes nothing that exists, so it is safe to run on every start. `new` touches no database, so building one per request is cheap. Every conversation shares the pool and the tables, told apart by the id given to `new`. `MySqlStorage` and `SqliteStorage` are the same over a `MySqlPool` and a `SqlitePool`.

| Table | Holds |
|---|---|
| `freyja_messages` | One row per message: an auto-increment `id`, the `conversation` id, and the `message` as JSON text |
| `freyja_state` | The state slot: one row per `conversation` and `name`, the `value` as JSON text |

`load` orders by the auto-increment id, never a timestamp. `append` writes a turn in one transaction, so a crash saves all of it or none. `clear` deletes the conversation's messages and state in one transaction, and succeeds on a conversation that is already empty. A message is stored as text, not as Postgres `jsonb`, because `jsonb` reorders keys and provider reasoning data must replay byte for byte. It can still be queried with `message::jsonb`.

On MySQL and MariaDB, ids are `VARCHAR(255)`, because MySQL cannot index a `TEXT` column, so a conversation id is at most 255 characters. Bodies are `LONGTEXT`, because MySQL's `TEXT` stops at 64 KB and a message carrying an image can be larger. The `mysql` feature leaves out sqlx's `mysql-rsa`, which carries an unfixed advisory. sqlx uses TLS when the server offers it, which covers MySQL's default login. A server without TLS that uses `caching_sha2_password` needs `sqlx/mysql-rsa`, enabled in your own sqlx dependency.

`load` reads the whole conversation on every send. A [memory](../guides/memory.md) bounds what reaches the model, not what is read from the database, which is fine into the thousands of messages.

## `storage()` returns the backend

```rust
let held = chat.storage();
```

`Conversation::storage` returns a reference to the backend itself. For `InMemoryStorage`, `messages` on that reference borrows the whole transcript, including everything a window would leave out of the next request, which is how a caller checks what has actually accumulated rather than what was last sent. It is an inherent method rather than a `Deref` to `[Message]`, because a struct holding a vector is not a smart pointer and a `Deref` would commit this type's public surface to every method a slice has.

## The repair pass

`send` runs a crate-private repair pass on whatever `load` returns, before sending it. The pass drops any tool result whose originating call is absent, and any tool call whose result is absent, removing a message left with no content once its dropped half is gone. It also checks position, not only presence: a result is kept only when the call it answers strictly precedes it, so a backend that hands back a result ahead of its call loses both messages, the call going too because a call with no usable answer is rejected on the wire anyway. This protects a hand-written backend that trims on the wrong boundary or sorts on the wrong column: a backend cut at an arbitrary message rather than a group boundary can hand back a dangling call or a dangling result, and a backend ordering by a timestamp can hand back a pair in the wrong order, and every provider rejects both shapes with an error that says nothing about trimming or ordering. Repair runs unconditionally, once, after every `load`, on whatever the agent's memory and the backend's own `load` already cut, so a backend that knows nothing about tool pairing cannot produce a request that fails this way.

## A worked external backend

[`freyja-sqlx`](#freyja-sqlx-keeps-it-in-postgres-mysql-or-sqlite) is ready made. This section shows what writing one of your own takes, for another database or a schema you already have. This backend keys its row by a conversation id bound once at construction, so `load`, `append`, and `clear` need no parameter for which conversation they mean.

```rust
struct MyStorage {
    pool: PgPool,
    conversation_id: Uuid,
}

impl MyStorage {
    fn new(pool: PgPool, conversation_id: Uuid) -> Self {
        Self { pool, conversation_id }
    }
}

impl Storage for MyStorage {
    fn load(&mut self) -> StorageFuture<'_, Vec<Message>> {
        Box::pin(async move {
            let rows = sqlx::query_as::<_, MessageRow>(
                "SELECT payload, seq FROM (
                     SELECT payload, seq FROM turns
                     WHERE conversation_id = $1
                     ORDER BY seq DESC
                     LIMIT 200
                 ) recent
                 ORDER BY seq ASC",
            )
            .bind(self.conversation_id)
            .fetch_all(&self.pool)
            .await?;
            Ok(rows.into_iter().map(|row| row.payload).collect())
        })
    }

    fn append(&mut self, messages: Vec<Message>) -> StorageFuture<'_, ()> {
        Box::pin(async move {
            for message in messages {
                sqlx::query("INSERT INTO turns (conversation_id, payload) VALUES ($1, $2)")
                    .bind(self.conversation_id)
                    .bind(sqlx::types::Json(message))
                    .execute(&self.pool)
                    .await?;
            }
            Ok(())
        })
    }

    fn clear(&mut self) -> StorageFuture<'_, ()> {
        Box::pin(async move {
            sqlx::query("DELETE FROM turns WHERE conversation_id = $1")
                .bind(self.conversation_id)
                .execute(&self.pool)
                .await?;
            Ok(())
        })
    }
}
```

`pool` is a clone of a connection pool the application already holds, so building a `MyStorage` per conversation is cheap. The `LIMIT 200` bounds what the database sends, so a long conversation does not stream its entire history across the wire on every turn, and that is the only trimming this backend does. The cut it makes may land anywhere, including between a tool call and the result answering it, and a raw row limit has no way to know the difference. That is fine: the crate-private repair pass that runs inside `Conversation::send` drops both halves of a pair the cut separated, before the request is built, so a backend author never needs to know what a turn group is or reach for anything group aware to stay safe. Ordering is by `seq`, a column the schema defines as strictly monotonic, generated by the database on insert, never by a timestamp column: a timestamp only carries second, or at best millisecond, resolution, and two inserts issued close together can commit in either order relative to their clock reading, so a `SELECT ... ORDER BY inserted_at` can return a tool result ahead of the call it answers even though the call was appended first. A strictly monotonic sequence has no such window.

## Two limits

A caller who deliberately shares one backend between two conversations still races: `Storage`'s `&mut self` methods only stop two `send` calls, or a `send` and a `clear`, on the same `Conversation` from overlapping, they do nothing about two different `Conversation` values pointed at the same underlying rows, and a backend built to allow that has to serialize it itself.

`Conversation::send` always appends a turn before running the loop, so it cannot replay a stored transcript with nothing new added. To continue a run that stopped at `StopReason::MaxTurns` with nothing added, call `Conversation::resume`.

## `StorageError`

```rust
pub type StorageError = Box<dyn std::error::Error + Send + Sync>;
```

A backend fails with a boxed standard error rather than `freyja::Error`, because every variant of `Error` carries an endpoint, and every variant describes something that went wrong talking to a provider, which a storage backend has no part of: a database timeout or a disk error is not a provider failure. `Conversation::send` wraps whatever a backend returns into `Error::InvalidRequest`, so callers still only ever see one error type back from `send`.

## What is not built

Freyja ships `InMemoryStorage` (holding a `Vec<Message>` and its state slot), `JsonlStorage` (the same, written through to a file), `impl Storage for Vec<Message>` so a transcript you hold yourself can be passed as `&mut history`, and forwarding impls for `&mut T` and `Box<T>`. `freyja-sqlx` adds Postgres, MySQL and SQLite. A backend for another database, such as Redis, is not built. It is written against the `Storage` trait as it stands and needs nothing else from this crate: `Message` already derives `Serialize` and `Deserialize`, so a backend only has to move bytes and implement three methods, and `freyja::testing::storage_conformance` checks it.
