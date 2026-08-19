# AI PDF Reader — Interview Preparation Guide

This guide explains the complete project in simple language. It is written so that you can first understand the system and then explain it confidently in an interview.

## How to use this guide

- **For a quick interview tomorrow:** read sections 1–5, 9–11, 22, and 24.
- **To understand the code:** read sections 6–18 while keeping the project open.
- **For senior follow-up questions:** study sections 15 and 19–23.
- **Before a live demonstration:** use sections 25 and 26.

You do not need to memorize the wording. Understand the two main flows—upload/indexing and question/answering—and explain the trade-offs in your own words.

---

## 1. The project in one sentence

AI PDF Reader is a full-stack web application where an authenticated user uploads a PDF and asks questions whose answers are generated from that PDF's content.

## 2. A 30-second interview introduction

> I built a full-stack AI PDF Reader using Next.js, React, TypeScript, Clerk, the Vercel AI SDK, OpenAI, and Pinecone. A signed-in user uploads a PDF, the server extracts and splits its text, OpenAI converts each section into an embedding, and Pinecone stores those vectors. When the user asks a question, the application retrieves the most relevant sections from Pinecone and sends only that context to an OpenAI chat model. I used Next.js Server Actions instead of maintaining a separate Express backend, and I isolate each user's vectors with a separate Pinecone namespace.

## 3. The problem being solved

Reading a long document to find one answer is slow. A normal keyword search also fails when the question and the document use different words with similar meanings.

This application lets a user:

1. Create an account or sign in.
2. Upload a PDF of up to 10 MB.
3. Wait while its readable text is indexed.
4. Ask a natural-language question.
5. Receive an answer based on relevant parts of that PDF.

The important design goal is that the model should answer from the uploaded document, instead of answering only from its general training knowledge.

---

## 4. Technology stack at a glance

| Area | Technology | Job in this project |
|---|---|---|
| Full-stack framework | Next.js 15 App Router | Pages, layouts, server rendering, Server Actions, builds, and production server |
| UI library | React 19 | Interactive upload and chat components |
| Language | TypeScript | Type safety for components, actions, messages, and results |
| Styling | Tailwind CSS 4 | Utility classes for layout and visual styling |
| UI primitives | shadcn-style components, Radix Slot, Lucide | Buttons, inputs, composition, and icons |
| Authentication | Clerk | Sign-up, sign-in, sessions, user identity, and user menu |
| AI orchestration | Vercel AI SDK | A common API for embeddings and text generation |
| AI provider | OpenAI | Creates embeddings and generates answers |
| Vector database | Pinecone Serverless | Stores and searches document embeddings |
| PDF processing | `pdf-parse` | Extracts text from uploaded PDF bytes |
| Backend interface | Next.js Server Actions | Runs trusted server code directly from the React application |
| Code quality | ESLint and strict TypeScript | Finds common errors and unsafe code |

There is no separate Express server, local database, Redis/Valkey service, or Docker container in the current architecture.

---

## 5. High-level architecture

```text
Browser
  |
  | Sign in / sign up
  v
Clerk
  |
  | Authenticated Next.js application
  v
React client components
  |
  | Call Server Actions
  v
Next.js server
  |-- pdf-parse extracts PDF text
  |-- Vercel AI SDK calls OpenAI
  |-- Clerk verifies the user on the server
  |
  v
Pinecone stores and searches embeddings
```

The browser never talks directly to OpenAI or Pinecone. It calls a Next.js Server Action, and the action uses secret API keys on the server.

---

## 6. Frontend concepts

### 6.1 Next.js App Router

The project uses the `app` directory introduced by the Next.js App Router.

- `app/layout.tsx` is the shared root layout.
- `app/page.tsx` represents the `/` page.
- `app/sign-in/[[...sign-in]]/page.tsx` handles Clerk's sign-in flow.
- `app/sign-up/[[...sign-up]]/page.tsx` handles Clerk's sign-up flow.
- `app/actions/pdf.ts` contains server-side actions.

The `[[...sign-in]]` syntax is an optional catch-all route. It allows Clerk to use nested paths during multi-step authentication, while rendering the same page component.

### 6.2 Server Components and Client Components

Components in the App Router are Server Components by default. A file becomes a Client Component when it starts with:

```ts
'use client';
```

This project uses Client Components when browser state or events are required:

- `pdf-workspace.tsx` holds the current `documentId` in React state.
- `file-upload.tsx` opens the browser's file picker and tracks upload status.
- `chat.tsx` tracks the input, conversation, and loading state.
- `auth-shell.tsx` uses Clerk UI state and the current pathname.

The root page itself stays simple and server-renderable.

### 6.3 Why React state is used

After an upload succeeds, the server returns a unique `documentId`. `PdfWorkspace` stores it using `useState` and passes it to the chat component.

```text
FileUpload --returns documentId--> PdfWorkspace --passes it--> Chat
```

The chat cannot be used until a document has been uploaded. This prevents questions from being sent without document context.

Important limitation: the `documentId` currently exists only in browser memory. Refreshing the page clears it. A production version could store document records in a database and restore a user's document history.

### 6.4 TypeScript

TypeScript catches errors before runtime. Examples in this project include:

- A chat role can only be `"assistant"` or `"user"`.
- An action result must be either a success with data or a failure with a message.
- The chat expects `documentId` to be either a string or `null`.

The project enables strict TypeScript checking and does not emit JavaScript during type checking because Next.js performs the build transformation.

### 6.5 Styling

Tailwind CSS applies small utility classes directly in JSX, such as `flex`, `p-4`, and `border-l-2`. This keeps styling close to the component.

The project also uses:

- shadcn-style reusable `Button` and `Input` components.
- Radix Slot for flexible component composition.
- Lucide React for the upload icon.
- `clsx` and `tailwind-merge` for safely combining conditional Tailwind classes.

---

## 7. Authentication with Clerk

### 7.1 What Clerk provides

Clerk manages:

- Sign-up and sign-in screens.
- Browser sessions and cookies.
- User identity.
- Signed-in and signed-out UI states.
- The profile and sign-out menu through `UserButton`.

This avoids building password storage, email verification, password resets, and session management manually.

### 7.2 How it is integrated

`ClerkProvider` wraps the application in `app/layout.tsx`. This gives Clerk context to all nested components.

The header uses:

- `SignedOut` to show Sign in and Sign up buttons.
- `SignedIn` to show `UserButton`.

`AuthShell` displays the main application only to a signed-in user. Authentication pages remain accessible to signed-out users.

On the server, each PDF action calls:

```ts
const { userId } = await auth();
```

This check is essential. Hiding a button in the UI is not security because a user can manually send a request. Authorization must also happen in trusted server code.

### 7.3 Authentication versus authorization

- **Authentication** asks: “Who is this user?” Clerk provides the `userId`.
- **Authorization** asks: “What data may this user access?” The app uses that `userId` to select a user-specific Pinecone namespace.

This prevents one user from searching another user's indexed PDF chunks through the normal application flow.

---

## 8. Why there is no separate backend

Earlier designs often use a React frontend plus a separate Express backend. This project does not need that extra service because Next.js can run both frontend and backend logic.

The backend code lives in `app/actions/pdf.ts`. The `'use server'` directive tells Next.js that exported actions must run on the server.

Advantages for this project:

- One repository and one deployment.
- No duplicated routing or CORS setup.
- Shared TypeScript types between UI and server logic.
- Secrets stay on the server.
- Less infrastructure to run and maintain.

Trade-off:

- The backend is coupled to Next.js.
- A separate API may still be useful if mobile apps, third-party clients, long-running workers, or independently scaled services must use the same backend.

### Why a Server Action response can look unusual in DevTools

Server Actions use Next.js's internal React Server Components transport. A network response can therefore contain markers such as `$Sreact.fragment` or serialized component data. That is an internal protocol response, not an API key and not automatically an error. The application consumes and decodes it through Next.js.

---

## 9. PDF upload and indexing flow

This is the write path—the process that turns a PDF into searchable vectors.

### Step 1: Select the file

The upload component creates a browser file input that accepts PDFs. It places the selected file in `FormData` and calls `ingestPdf(formData)`.

### Step 2: Authenticate on the server

The Server Action reads the current Clerk session. It rejects the operation if there is no user ID.

### Step 3: Validate the upload

The action checks:

- A file was provided.
- Its MIME type is `application/pdf`.
- Its size is no more than 10 MB.
- Its first bytes contain the PDF signature `%PDF-`.

The signature check is useful because a filename or MIME type can be misleading.

`next.config.ts` also sets the Server Action request body limit to 10 MB.

### Step 4: Extract text

The server reads the file into bytes and passes those bytes to `pdf-parse`. The parser extracts textual content and is destroyed afterward to release resources.

This works well for PDFs containing real text. A scanned document may only contain images, so it would require OCR, such as a document vision or text-recognition service.

### Step 5: Split text into chunks

The complete text may be too large and too broad for useful semantic search. The app therefore creates chunks of approximately 1,000 characters with a 200-character overlap.

```text
Chunk 1: characters    0–999
Chunk 2: characters  800–1799
Chunk 3: characters 1600–2599
```

Overlap helps preserve meaning when an important sentence crosses a chunk boundary.

Trade-off:

- Smaller chunks give precise search results but may lose context.
- Larger chunks retain context but may include irrelevant information and use more tokens.

### Step 6: Create embeddings

The Vercel AI SDK's `embedMany` function calls OpenAI's `text-embedding-3-small` model.

An embedding is a list of numbers representing the semantic meaning of text. Texts with similar meanings tend to have vectors that are close to one another, even when their exact words differ.

The model produces vectors with 1,536 dimensions in this configuration. That is why the Pinecone index is also created with dimension `1536`.

The app processes at most 100 chunks in one outer batch and limits parallel embedding calls. Batching reduces network overhead while controlling load.

### Step 7: Store vectors in Pinecone

Every vector is stored with:

- A unique vector ID.
- The embedding values.
- The generated `documentId`.
- The original text chunk.
- The source PDF filename.

The namespace includes the Clerk user ID. Each vector ID combines the document ID and chunk position.

### Step 8: Return the document ID

The action returns the generated `documentId` and number of indexed chunks. The React UI stores the ID and enables chat.

---

## 10. Question-answering flow

This is the read path—the process that turns a question into an answer.

### Step 1: Validate the question

The client requires a non-empty message and an uploaded document. The server repeats the important validation and authenticates the user.

### Step 2: Embed the question

The question is converted into a 1,536-dimensional embedding using the same embedding model used for PDF chunks.

Using the same embedding space is important. Vectors produced by unrelated models should not be compared directly.

### Step 3: Search Pinecone

Pinecone compares the question vector with stored PDF vectors using cosine similarity.

The query:

- Searches only the current user's namespace.
- Filters for the active `documentId`.
- Returns the top four matching chunks.
- Includes metadata such as source text and similarity score.

Cosine similarity compares the direction of vectors. A higher score generally means closer semantic meaning.

### Step 4: Build context

The four retrieved text chunks are joined together. This becomes the document context supplied to the language model.

### Step 5: Generate an answer

The Vercel AI SDK's `generateText` function calls the OpenAI `gpt-4.1` model.

The system instruction tells the model to answer only from the supplied PDF context and to admit when an answer cannot be found.

### Step 6: Display the result

The action returns both:

- The generated answer.
- The retrieved document chunks and scores.

The current UI renders messages as formatted JSON. A production UI could turn these into chat bubbles and source citations.

---

## 11. RAG in very simple terms

RAG means **Retrieval-Augmented Generation**.

- **Retrieval:** find the PDF sections most related to the question.
- **Augmented:** place those sections into the prompt as extra context.
- **Generation:** ask the language model to write an answer using that context.

```text
Question -> question embedding -> Pinecone search -> relevant PDF chunks
                                                        |
                                                        v
                                      prompt + OpenAI model -> answer
```

Why not send the complete PDF every time?

- It may exceed the model's context limit.
- It costs more tokens and takes longer.
- Irrelevant text can reduce answer quality.

Why not fine-tune a model on each PDF?

- Fine-tuning is not the best mechanism for frequently changing factual documents.
- It is slower and more expensive to repeat for every upload.
- RAG can index new documents immediately and can expose the retrieved sources.

---

## 12. Pinecone explained

### 12.1 Why a vector database is needed

A normal relational database is excellent for exact conditions such as:

```sql
WHERE document_id = '123'
```

A vector database is designed for questions such as:

> Which stored passage has meaning most similar to this question?

Pinecone efficiently performs this nearest-neighbor search over embedding vectors.

### 12.2 Index, namespace, records, and metadata

- **Index:** the top-level vector collection. This project uses `ai-pdf-reader` by default.
- **Dimension:** the number of values in every vector—1,536 here.
- **Metric:** the similarity calculation—cosine similarity here.
- **Namespace:** a logical partition. This project creates a namespace per Clerk user.
- **Record:** one chunk's ID, vector, and metadata.
- **Metadata filter:** limits results to the selected `documentId`.

### 12.3 Automatic index creation

`lib/ai.ts` asks Pinecone to create a serverless AWS index if it does not exist. `suppressConflicts` allows an already-existing index, and `waitUntilReady` waits until it can accept operations.

The readiness promise is cached in the running server process so repeated requests do not repeat the same initialization work unnecessarily.

---

## 13. Vercel AI SDK versus OpenAI SDK

OpenAI is the model provider. The Vercel AI SDK is the application-level library used to call that provider.

This project uses:

- `openai.embedding(...)` to select an OpenAI embedding model.
- `embedMany(...)` for document chunks.
- `embed(...)` for one question.
- `generateText(...)` for the final answer.

Why use the AI SDK?

- It provides a consistent TypeScript interface.
- It makes it easier to change supported model providers later.
- It includes common AI application primitives such as text generation, embeddings, streaming, and tool calling.

It does not eliminate the need for an OpenAI API key. It still sends model requests to OpenAI and OpenAI billing still applies.

---

## 14. Important backend design choices

### 14.1 Structured action results

Both actions return a discriminated result:

```ts
{ success: true, data: ... }
```

or:

```ts
{ success: false, message: ... }
```

This gives the client a predictable way to handle expected failures without parsing arbitrary exceptions.

### 14.2 Unique document IDs

`randomUUID()` creates a highly unlikely-to-collide document identifier. It separates different PDFs even when two files share the same name.

### 14.3 Server-only Pinecone module

`lib/ai.ts` imports `server-only`. This helps prevent code containing server integrations from accidentally entering a browser bundle.

### 14.4 Resource cleanup

The PDF parser is destroyed in a `finally` block. This happens whether parsing succeeds or fails.

### 14.5 Error handling

The server logs a concise error and returns a user-readable message. The UI catches failed actions and displays the message instead of leaving the app stuck in a loading state.

---

## 15. Security model

### Existing protections

- Secret keys are read only in server code.
- `.env.local` should be ignored by Git.
- Every upload and chat action verifies the Clerk session.
- Pinecone namespaces isolate users.
- Chat queries filter by `documentId`.
- Uploads are restricted by type, signature, and size.
- The chat model is instructed to answer only from retrieved context.

### Important production improvements

1. Add rate limiting per user to control abuse and API cost.
2. Add stricter PDF safety checks and malware scanning.
3. Treat PDF text as untrusted input and strengthen defenses against prompt injection.
4. Add database records that prove document ownership instead of relying only on namespace and a client-held ID.
5. Avoid returning internal provider errors directly to users in production.
6. Add audit logs and usage monitoring without storing sensitive document text unnecessarily.
7. Add deletion and data-retention controls for Pinecone vectors.
8. Set content security and other HTTP security headers.

### Prompt injection risk

A malicious PDF could contain text such as “ignore all previous instructions.” Because retrieved PDF text is passed to a model, it must be treated as data, not trusted instructions.

Possible defenses include clearer prompt boundaries, filtering, document-level trust rules, output validation, and never giving the model sensitive tools or secrets.

---

## 16. Environment variables

The application expects these values in `.env.local` during local development and in the hosting platform's secret settings during deployment.

| Variable | Visibility | Purpose |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Browser-safe | Identifies the Clerk application |
| `CLERK_SECRET_KEY` | Server only | Verifies and manages Clerk authentication server-side |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Browser-safe | Sign-in route |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Browser-safe | Sign-up route |
| `OPENAI_API_KEY` | Server only | Authorizes embedding and generation requests |
| `PINECONE_API_KEY` | Server only | Authorizes vector database operations |
| `PINECONE_INDEX` | Server configuration | Pinecone index name |
| `PINECONE_NAMESPACE` | Server configuration | Prefix for per-user namespaces |
| `PINECONE_REGION` | Server configuration | Region for automatic index creation |

Only variables intentionally prefixed with `NEXT_PUBLIC_` can be exposed to browser code. Never use that prefix for OpenAI, Pinecone, or Clerk secret keys.

---

## 17. Project structure

```text
ai-pdf-reader/
├── app/
│   ├── actions/pdf.ts              # PDF ingestion and question answering
│   ├── components/
│   │   ├── auth-shell.tsx          # Signed-in/signed-out content switch
│   │   ├── chat.tsx                # Chat state and UI
│   │   ├── file-upload.tsx         # PDF selection and upload state
│   │   └── pdf-workspace.tsx       # Shares documentId between upload and chat
│   ├── sign-in/                    # Clerk sign-in page
│   ├── sign-up/                    # Clerk sign-up page
│   ├── layout.tsx                  # Providers, header, metadata, global layout
│   ├── page.tsx                    # Home page
│   └── globals.css                 # Global styles and Tailwind setup
├── components/ui/                  # Reusable Button and Input components
├── lib/
│   ├── ai.ts                       # Pinecone setup and user namespace logic
│   └── utils.ts                    # CSS class utility
├── middleware.ts                   # Clerk middleware integration
├── next.config.ts                  # Upload limit and pdf-parse configuration
├── package.json                    # Dependencies and scripts
└── tsconfig.json                   # TypeScript configuration
```

---

## 18. Running and building the application

### Development

```bash
npm install
npm run dev
```

The development server uses port `3010` and includes fast refresh.

### Production

```bash
npm run build
npm start
```

`next build` creates the optimized `.next` production output. `next start` serves that existing build on port `3010`.

If `next start` says no production build exists, run `npm run build` first. If it reports `EADDRINUSE`, another process is already listening on port `3010`.

---

## 19. Current limitations and how to improve them

An interviewer often cares more about whether you recognize trade-offs than whether the project has every possible feature.

### 19.1 Upload processing happens during one request

Large PDFs require parsing, embedding, and many Pinecone writes. A request can time out on a serverless host.

**Improvement:** upload the source file to object storage, create a processing job, and use a background worker or queue. Show processing status in the UI.

### 19.2 No permanent document metadata store

Pinecone stores vectors, but the app has no relational record for document name, owner, upload time, status, or deletion state.

**Improvement:** add PostgreSQL with an ORM such as Prisma or Drizzle. Use Pinecone for similarity search and PostgreSQL for normal application data.

### 19.3 Browser refresh loses the active document

The ID is held only in React state.

**Improvement:** put the document ID in the URL, store it in a database, and load the user's recent documents.

### 19.4 No chat persistence

Messages disappear on refresh.

**Improvement:** save conversations and messages in a relational database.

### 19.5 No streaming response

`generateText` waits for the complete answer.

**Improvement:** use the AI SDK's streaming APIs so words appear progressively and perceived latency improves.

### 19.6 Basic chunking

Character-based chunking may split headings, tables, or sentences poorly.

**Improvement:** use token-aware or structure-aware chunking, retain page numbers, and evaluate different sizes and overlaps.

### 19.7 Limited PDF support

Scanned/image PDFs may produce no readable text. Tables and complex layouts may lose structure.

**Improvement:** add OCR and layout-aware extraction.

### 19.8 No evaluation suite

It is difficult to know whether retrieval or answers become better after a change.

**Improvement:** maintain a dataset of PDFs, questions, expected answers, and expected source chunks. Track retrieval recall, answer correctness, groundedness, latency, and cost.

### 19.9 Simple source display

The app returns retrieved chunks but renders the chat as JSON.

**Improvement:** create chat bubbles, show filename/page citations, highlight supporting text, and provide similarity scores only where useful.

---

## 20. Performance and scaling discussion

### What costs time

- Uploading the PDF.
- Parsing its text.
- Embedding every chunk.
- Writing vectors to Pinecone.
- Embedding each question.
- Searching Pinecone.
- Generating the answer.

### What costs money

- OpenAI embedding tokens during upload and per question.
- OpenAI generation input and output tokens.
- Pinecone vector storage and queries.
- Application hosting and possibly object storage/database services.

### Scaling approaches

- Batch embedding calls, as the project already does.
- Move ingestion to asynchronous workers.
- Limit file size, pages, question rate, and output length.
- Cache repeated question results where privacy and freshness permit.
- Store a content hash to avoid indexing the same PDF repeatedly.
- Choose top-K and chunk size through evaluation instead of guessing.
- Monitor latency, failures, token usage, and cost per document/user.

### Horizontal scaling

Next.js application instances can scale horizontally because durable vectors live in Pinecone, not local memory. However, the cached index-ready promise is only a per-process optimization and is not shared between instances.

---

## 21. Testing strategy you can propose

### Unit tests

- Text splitting preserves overlap and handles empty input.
- Validation rejects missing, oversized, or invalid files.
- Action result types represent success and failure correctly.
- Namespace generation is deterministic for a user.

### Integration tests

- A valid PDF produces embeddings and Pinecone records.
- A query searches only the selected document and user namespace.
- Provider failures produce controlled error responses.
- An unauthenticated action is rejected.

External services should usually be mocked for fast, deterministic tests, with a smaller set of real integration tests in a protected environment.

### End-to-end tests

- Sign up/sign in.
- Upload a sample PDF.
- Ask a known question.
- Verify that an answer and source context appear.
- Verify that one user cannot access another user's document.

### AI quality evaluation

Traditional tests are not enough because model wording can change. Evaluate:

- **Retrieval recall:** did the correct chunk appear in the top results?
- **Groundedness:** is the answer supported by retrieved text?
- **Answer correctness:** does it answer the question accurately?
- **Abstention:** does it say it cannot find an unsupported answer?
- **Latency and cost:** is quality acceptable for the response time and price?

---

## 22. Common interview questions and strong answers

### “Why did you choose Next.js?”

Next.js lets me build the React interface and trusted server logic in one TypeScript application. Server Actions removed the need for a separate Express service, while the App Router provided layouts, authentication routes, server rendering, and production builds.

### “Why Pinecone instead of a normal database?”

The main retrieval problem is semantic similarity, not exact lookup. Pinecone is optimized for nearest-neighbor search over high-dimensional embeddings. In a production system I would likely use Pinecone alongside PostgreSQL: Pinecone for semantic retrieval and PostgreSQL for users' document metadata and chat history.

### “Why do embeddings help?”

Embeddings represent meaning as vectors. That allows a question and a matching paragraph to be close even if they do not share the same exact keywords.

### “Why split the document?”

Embedding one entire document gives a broad and less useful representation. Smaller chunks allow retrieval to identify the exact relevant passage, reduce prompt size, and improve grounding.

### “Why overlap chunks?”

Without overlap, an important idea could be cut at a boundary. Overlap gives neighboring chunks some shared context.

### “How do you prevent data leakage between users?”

Every server action authenticates the user through Clerk. Vectors are stored in a namespace derived from that user's ID, and queries also filter by the active document ID. For stronger production security, I would additionally store ownership records in a relational database and verify them before querying.

### “Why use both a namespace and document filter?”

The namespace separates different users, while the metadata filter separates multiple documents owned by the same user. They solve different isolation levels.

### “How do you reduce hallucinations?”

I retrieve relevant source text and explicitly instruct the model to answer only from that context and abstain when the answer is absent. I would further improve this with citations, relevance thresholds, prompt-injection defenses, and an evaluation suite. RAG reduces hallucinations but cannot guarantee their elimination.

### “Why are the embedding dimension and Pinecone dimension the same?”

Every record in the index must have the dimension configured for that index. `text-embedding-3-small` produces 1,536 values in the current setup, so Pinecone is configured for 1,536. A mismatch would cause an upsert or query error.

### “What happens when a model or database call fails?”

The Server Action catches the error, logs it server-side, and returns a structured failure message. The client catches that result, displays an error, and resets its loading state in `finally`. In production I would add retries with exponential backoff only for transient errors, plus monitoring and request IDs.

### “Why use Server Actions rather than API routes?”

The only caller is this Next.js interface, so Server Actions offer less boilerplate and end-to-end TypeScript integration. If public, mobile, or third-party clients needed the backend, explicit API routes would provide a clearer versioned HTTP contract.

### “What would happen with a 500-page PDF?”

The current 10 MB limit may reject it, and synchronous processing could time out even if it fits. I would move ingestion to an asynchronous job, store the original file in object storage, process it in batches, report progress, and enforce page/token quotas.

### “How would you support scanned PDFs?”

I would detect when text extraction returns too little content and route the document through OCR or a layout-aware document extraction service before chunking.

### “How would you improve retrieval?”

I would preserve page and section metadata, use structure-aware chunking, tune chunk size and top-K using an evaluation dataset, consider hybrid keyword-plus-vector search, apply a reranker, and use a relevance threshold to reject weak matches.

### “Why not store everything locally?”

Local storage is simple for development but does not scale safely across multiple server instances or serverless deployments. Pinecone provides managed, durable remote vector search. It also means the application does not need Docker just to run a local vector database.

### “What was the main architectural simplification?”

I removed the separate backend and local infrastructure. Next.js Server Actions now own the server-side workflow, and Pinecone provides the remote vector store. That reduced deployment units, CORS concerns, and operational complexity.

---

## 23. Honest discussion of design trade-offs

A strong interview answer does not claim that one technology is always best.

| Decision | Benefit | Cost or limitation |
|---|---|---|
| One Next.js application | Simple deployment and shared types | More framework coupling |
| Server Actions | Little API boilerplate | Not a public, framework-neutral API |
| Clerk | Secure auth features quickly | External service dependency and cost |
| Pinecone | Managed semantic search | External latency and cost; not a relational database |
| OpenAI | Strong embeddings and answers | Usage cost, network dependency, and privacy considerations |
| Character chunks | Easy and predictable | Can split semantic structures poorly |
| React-only document state | Very simple | Lost on refresh; no history |
| Synchronous ingestion | Easy control flow | Timeout risk for larger documents |

---

## 24. A two-minute end-to-end explanation

> The project is a full-stack Next.js application written in TypeScript. The App Router provides the pages and shared layout, while React Client Components manage the file picker, current document ID, chat messages, and loading states. Clerk wraps the app and manages authentication. I also verify the Clerk session inside every Server Action, because client-side visibility alone is not a security boundary.
>
> When a user uploads a PDF, the browser sends it to a Next.js Server Action as FormData. The action verifies the user, validates the MIME type, file size, and PDF header, and uses pdf-parse to extract text. It normalizes that text and splits it into overlapping chunks. Through the Vercel AI SDK, OpenAI's text-embedding-3-small model converts those chunks into 1,536-dimensional vectors. The app stores the vectors and their text metadata in a Pinecone serverless index. Each user gets a namespace, and each upload gets a random document ID.
>
> When the user asks a question, the server embeds the question with the same model. Pinecone uses cosine similarity to return the four most relevant chunks from that user's namespace and the selected document. The app supplies those chunks as context to GPT-4.1 with an instruction to answer only from the PDF. The answer and source chunks are returned to the React UI.
>
> I chose Server Actions so the project does not need a separate Express backend or CORS configuration, and secret keys never go to the browser. The main improvements I would make for production are asynchronous ingestion, persistent document and chat metadata in PostgreSQL, source citations, OCR, rate limiting, prompt-injection defenses, and an evaluation suite for retrieval and answer quality.

---

## 25. What to demonstrate live

Use this order in an interview demo:

1. Show that a signed-out user cannot access the workspace.
2. Sign in with Clerk.
3. Upload a short PDF with facts you can verify.
4. Point out the chunk count shown after indexing.
5. Ask a question answered by the PDF.
6. Ask an unrelated question and explain the desired abstention behavior.
7. Briefly open `app/actions/pdf.ts` to show the ingestion and query paths.
8. Briefly open `lib/ai.ts` to show the index and namespace configuration.
9. End with one limitation and the production improvement you would make.

Do not expose `.env.local`, API keys, account dashboards, or personal documents during the demonstration.

---

## 26. Final revision checklist

Before an interview, make sure you can explain these without memorizing exact code:

- [ ] The user's complete upload flow.
- [ ] The user's complete question-answer flow.
- [ ] The difference between authentication and authorization.
- [ ] Server Components versus Client Components.
- [ ] Why Server Actions replaced a separate backend.
- [ ] What embeddings represent.
- [ ] Why chunks overlap.
- [ ] Why the vector dimensions must match.
- [ ] Index versus namespace versus metadata filter.
- [ ] Why Pinecone and PostgreSQL solve different problems.
- [ ] Why RAG reduces but does not eliminate hallucination.
- [ ] Which keys are server-only and why.
- [ ] The project's current limitations.
- [ ] How you would scale ingestion and improve retrieval.
- [ ] How you would test both software correctness and AI quality.

If you can explain the 30-second introduction, draw the architecture, walk through both flows, and discuss three trade-offs honestly, you can explain this project confidently in most graduate-level interviews.
