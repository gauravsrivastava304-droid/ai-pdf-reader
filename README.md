# PaperChat — AI PDF Reader

PaperChat is a full-stack Next.js application that lets authenticated users upload a PDF and ask questions grounded in that document.

## Tech stack

- Next.js 15, React 19, and TypeScript
- Clerk authentication
- Vercel AI SDK with OpenAI
- Pinecone serverless vector database
- `pdf-parse` for PDF text extraction
- Tailwind CSS and shadcn-style UI components

## How it works

1. A signed-in user uploads a PDF.
2. The server validates the file and extracts its text.
3. Text is split into overlapping sections.
4. OpenAI converts the sections into embeddings.
5. Pinecone stores the vectors in a user-specific namespace.
6. A question is embedded and matched against the selected document.
7. Relevant PDF sections are sent to the language model as context.
8. The application displays the grounded answer and supporting sources.

The backend is implemented with Next.js Server Actions, so no separate Express service or local database is required.

## Local setup

Install dependencies:

```bash
npm install
```

Copy the example environment file:

```bash
cp .env.example .env.local
```

Add your Clerk, OpenAI, and Pinecone credentials to `.env.local`. Never commit that file.

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3010](http://localhost:3010).

## Environment variables

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
OPENAI_API_KEY=
PINECONE_API_KEY=
PINECONE_INDEX=ai-pdf-reader
PINECONE_NAMESPACE=pdf-documents
PINECONE_REGION=us-east-1
```

## Production build

```bash
npm run build
npm start
```

## Architecture and interview notes

For a detailed explanation of the architecture, request flows, security decisions, trade-offs, scaling options, and interview questions, see [PROJECT_INTERVIEW_GUIDE.md](./PROJECT_INTERVIEW_GUIDE.md).
