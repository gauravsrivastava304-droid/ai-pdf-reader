import 'server-only';

import { Pinecone } from '@pinecone-database/pinecone';

const pineconeIndexName = process.env.PINECONE_INDEX ?? 'ai-pdf-reader';
const pineconeRegion = process.env.PINECONE_REGION ?? 'us-east-1';
const pineconeNamespace = process.env.PINECONE_NAMESPACE ?? 'pdf-documents';

let indexReady: Promise<void> | undefined;

const getPineconeClient = () => {
  if (!process.env.PINECONE_API_KEY) {
    throw new Error('PINECONE_API_KEY is not configured.');
  }

  return new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
};

export const getPineconeIndex = async () => {
  const pinecone = getPineconeClient();

  indexReady ??= pinecone.createIndex({
    name: pineconeIndexName,
    dimension: 1536,
    metric: 'cosine',
    spec: {
      serverless: {
        cloud: 'aws',
        region: pineconeRegion,
      },
    },
    suppressConflicts: true,
    waitUntilReady: true,
  }) as Promise<void>;

  await indexReady;
  return pinecone.index(pineconeIndexName);
};

export const getUserNamespace = (userId: string) =>
  `${pineconeNamespace}-${userId}`;
