'use server';

import { randomUUID } from 'node:crypto';
import { auth } from '@clerk/nextjs/server';
import { openai } from '@ai-sdk/openai';
import { embed, embedMany, generateText } from 'ai';
import { PDFParse } from 'pdf-parse';
import { getPineconeIndex, getUserNamespace } from '@/lib/ai';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const CHUNK_SIZE = 1000;
const CHUNK_OVERLAP = 200;
const EMBEDDING_BATCH_SIZE = 100;

type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; message: string };

export interface RetrievedDocument {
  pageContent: string;
  metadata: {
    source?: string;
    score?: number;
  };
}

const requireUserId = async () => {
  const { userId } = await auth();
  if (!userId) throw new Error('You must be signed in.');
  return userId;
};

const requireOpenAI = () => {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY is not configured.');
  }
};

const splitText = (text: string) => {
  const normalized = text.replace(/\s+/g, ' ').trim();
  const chunks: string[] = [];
  const step = CHUNK_SIZE - CHUNK_OVERLAP;

  for (let start = 0; start < normalized.length; start += step) {
    const chunk = normalized.slice(start, start + CHUNK_SIZE).trim();
    if (chunk) chunks.push(chunk);
  }

  return chunks;
};

export async function ingestPdf(
  formData: FormData,
): Promise<ActionResult<{ documentId: string; chunks: number }>> {
  try {
    const userId = await requireUserId();
    requireOpenAI();

    const file = formData.get('pdf');
    if (!(file instanceof File)) {
      return { success: false, message: 'Choose a PDF file to upload.' };
    }
    if (file.type !== 'application/pdf') {
      return { success: false, message: 'Only PDF files are supported.' };
    }
    if (file.size > MAX_FILE_SIZE) {
      return { success: false, message: 'The PDF must be 10 MB or smaller.' };
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    if (header !== '%PDF-') {
      return { success: false, message: 'The selected file is not a valid PDF.' };
    }

    const parser = new PDFParse({ data: bytes });
    let text = '';
    try {
      const result = await parser.getText();
      text = result.text;
    } finally {
      await parser.destroy();
    }

    const chunks = splitText(text);
    if (chunks.length === 0) {
      return { success: false, message: 'No readable text was found in the PDF.' };
    }

    const documentId = randomUUID();
    const pinecone = await getPineconeIndex();
    const namespace = getUserNamespace(userId);

    for (let offset = 0; offset < chunks.length; offset += EMBEDDING_BATCH_SIZE) {
      const batch = chunks.slice(offset, offset + EMBEDDING_BATCH_SIZE);
      const { embeddings } = await embedMany({
        model: openai.embedding('text-embedding-3-small'),
        values: batch,
        maxParallelCalls: 2,
      });

      await pinecone.upsert({
        namespace,
        records: batch.map((chunk, index) => ({
          id: `${documentId}-${offset + index}`,
          values: embeddings[index],
          metadata: {
            documentId,
            text: chunk,
            source: file.name,
          },
        })),
      });
    }

    return {
      success: true,
      data: { documentId, chunks: chunks.length },
    };
  } catch (error) {
    console.error(
      'PDF ingestion failed:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return {
      success: false,
      message: error instanceof Error ? error.message : 'PDF processing failed.',
    };
  }
}

export async function chatWithPdf(input: {
  message: string;
  documentId: string;
}): Promise<
  ActionResult<{ message: string; documents: RetrievedDocument[] }>
> {
  try {
    const userId = await requireUserId();
    requireOpenAI();

    const message = input.message.trim();
    if (!message || !input.documentId) {
      return { success: false, message: 'Upload a PDF and enter a question.' };
    }

    const { embedding } = await embed({
      model: openai.embedding('text-embedding-3-small'),
      value: message,
    });
    const pinecone = await getPineconeIndex();
    const result = await pinecone.query({
      namespace: getUserNamespace(userId),
      vector: embedding,
      topK: 4,
      includeMetadata: true,
      filter: { documentId: { $eq: input.documentId } },
    });
    const documents = result.matches.map((match) => ({
      pageContent:
        typeof match.metadata?.text === 'string' ? match.metadata.text : '',
      metadata: {
        source:
          typeof match.metadata?.source === 'string'
            ? match.metadata.source
            : undefined,
        score: match.score,
      },
    }));

    const context = documents.map((doc) => doc.pageContent).join('\n\n');
    const { text } = await generateText({
      model: openai('gpt-4.1'),
      system:
        'Answer only from the supplied PDF context. If the answer is absent, say that you could not find it in the PDF.',
      prompt: `PDF context:\n${context}\n\nQuestion: ${message}`,
    });

    return { success: true, data: { message: text, documents } };
  } catch (error) {
    console.error(
      'PDF chat failed:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Chat processing failed.',
    };
  }
}
