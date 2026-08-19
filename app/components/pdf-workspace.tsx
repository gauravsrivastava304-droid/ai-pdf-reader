'use client';

import * as React from 'react';
import FileUploadComponent from './file-upload';
import ChatComponent from './chat';

export default function PdfWorkspace() {
  const [documentId, setDocumentId] = React.useState<string | null>(null);

  return (
    <main className="min-h-[calc(100dvh-4rem)] bg-slate-50/80 p-3 sm:p-5 lg:p-6">
      <div className="mx-auto grid h-[calc(100dvh-5.5rem)] max-w-[1500px] gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="hidden min-h-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:flex lg:flex-col">
          <div className="border-b border-slate-100 p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">
              Your document
            </p>
            <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-950">
              Add a PDF to begin
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Upload a document, then ask questions and get answers grounded in
              its contents.
            </p>
          </div>
          <div className="flex flex-1 flex-col justify-between gap-6 p-5">
            <FileUploadComponent onUploaded={setDocumentId} />
            <div className="rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">
              <p className="font-semibold text-slate-700">Private by design</p>
              <p className="mt-1">
                Your document search is isolated to your signed-in account.
              </p>
            </div>
          </div>
        </aside>

        <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-4 lg:hidden">
            <FileUploadComponent onUploaded={setDocumentId} compact />
          </div>
          <ChatComponent documentId={documentId} />
        </section>
      </div>
    </main>
  );
}
