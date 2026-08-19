'use client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import * as React from 'react';
import { chatWithPdf, type RetrievedDocument } from '@/app/actions/pdf';
import {
  Bot,
  ChevronDown,
  FileSearch,
  FileText,
  LoaderCircle,
  Send,
  Sparkles,
  User,
} from 'lucide-react';

interface IMessage {
  role: 'assistant' | 'user';
  content?: string;
  documents?: RetrievedDocument[];
}

const ChatComponent: React.FC<{ documentId: string | null }> = ({
  documentId,
}) => {
  const [message, setMessage] = React.useState<string>('');
  const [messages, setMessages] = React.useState<IMessage[]>([]);
  const [isSending, setIsSending] = React.useState(false);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  React.useEffect(() => {
    setMessages([]);
    setMessage('');
  }, [documentId]);

  const handleSendChatMessage = async () => {
    const userMessage = message.trim();
    if (!userMessage || isSending) return;

    setMessage('');
    setIsSending(true);
    setMessages((prev) => [...prev, { role: 'user', content: userMessage }]);

    try {
      if (!documentId) {
        throw new Error('Upload a PDF before asking a question.');
      }
      const result = await chatWithPdf({ message: userMessage, documentId });

      if (!result.success) {
        throw new Error(result.message);
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: result.data.message,
          documents: result.data.documents,
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            error instanceof Error ? error.message : 'Chat request failed.',
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const submitMessage = (event: React.FormEvent) => {
    event.preventDefault();
    void handleSendChatMessage();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 px-5 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Sparkles className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Document assistant
            </h2>
            <p className="text-xs text-slate-500">
              {documentId ? 'PDF indexed and ready' : 'Waiting for a document'}
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${
            documentId
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-slate-100 text-slate-500'
          }`}
        >
          <span
            className={`size-1.5 rounded-full ${documentId ? 'bg-emerald-500' : 'bg-slate-400'}`}
          />
          {documentId ? 'Ready' : 'No PDF'}
        </span>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto bg-[radial-gradient(circle_at_top,_rgba(99,102,241,0.06),_transparent_32%)] px-4 py-6 sm:px-8">
        {messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center text-center">
            <span className="flex size-16 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
              {documentId ? (
                <FileSearch className="size-7" />
              ) : (
                <FileText className="size-7" />
              )}
            </span>
            <h3 className="mt-5 text-xl font-semibold tracking-tight text-slate-950">
              {documentId
                ? 'What would you like to know?'
                : 'Your PDF answers will appear here'}
            </h3>
            <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
              {documentId
                ? 'Ask a specific question and I’ll search the document for the most relevant answer.'
                : 'Upload a PDF to create a searchable knowledge base, then ask questions in plain English.'}
            </p>
            {documentId && (
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {[
                  'Summarize this document',
                  'What are the key points?',
                  'Explain the main topic',
                ].map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setMessage(suggestion)}
                    className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 shadow-sm transition hover:border-indigo-200 hover:text-indigo-700"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-6">
            {messages.map((chatMessage, index) => {
              const isUser = chatMessage.role === 'user';
              return (
                <div
                  key={`${chatMessage.role}-${index}`}
                  className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
                >
                  <span
                    className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
                      isUser
                        ? 'bg-slate-900 text-white'
                        : 'bg-indigo-100 text-indigo-700'
                    }`}
                  >
                    {isUser ? (
                      <User className="size-4" />
                    ) : (
                      <Bot className="size-4" />
                    )}
                  </span>
                  <div className={`max-w-[85%] ${isUser ? 'text-right' : ''}`}>
                    <div
                      className={`inline-block rounded-2xl px-4 py-3 text-left text-sm leading-6 shadow-sm ${
                        isUser
                          ? 'rounded-tr-md bg-slate-900 text-white'
                          : 'rounded-tl-md border border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{chatMessage.content}</p>
                    </div>
                    {!isUser &&
                      chatMessage.documents &&
                      chatMessage.documents.length > 0 && (
                        <details className="group mt-2 text-left">
                          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-indigo-600">
                            <FileText className="size-3.5" />
                            {chatMessage.documents.length} source sections
                            <ChevronDown className="size-3.5 transition group-open:rotate-180" />
                          </summary>
                          <div className="mt-2 space-y-2">
                            {chatMessage.documents.map((document, sourceIndex) => (
                              <div
                                key={`${document.metadata.source}-${sourceIndex}`}
                                className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                              >
                                <div className="flex items-center justify-between gap-3 text-xs">
                                  <span className="truncate font-medium text-slate-700">
                                    {document.metadata.source || 'Uploaded PDF'}
                                  </span>
                                  {typeof document.metadata.score === 'number' && (
                                    <span className="shrink-0 text-slate-400">
                                      {Math.round(document.metadata.score * 100)}% match
                                    </span>
                                  )}
                                </div>
                                <p className="mt-2 line-clamp-3 text-xs leading-5 text-slate-500">
                                  {document.pageContent}
                                </p>
                              </div>
                            ))}
                          </div>
                        </details>
                      )}
                  </div>
                </div>
              );
            })}
            {isSending && (
              <div className="flex items-start gap-3">
                <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
                  <Bot className="size-4" />
                </span>
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
                  <LoaderCircle className="size-4 animate-spin" />
                  Searching your document…
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      <form
        onSubmit={submitMessage}
        className="shrink-0 border-t border-slate-100 bg-white p-3 sm:p-4"
      >
        <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm transition focus-within:border-indigo-300 focus-within:ring-4 focus-within:ring-indigo-50">
          <Input
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder={
              documentId ? 'Ask anything about your PDF…' : 'Upload a PDF to begin'
            }
            aria-label="Message"
            className="h-11 flex-1 border-0 bg-transparent px-3 shadow-none focus-visible:ring-0"
          />
          <Button
            type="submit"
            size="icon"
            disabled={!message.trim() || isSending || !documentId}
            aria-label="Send message"
            className="size-10 rounded-xl bg-indigo-600 hover:bg-indigo-700"
          >
            {isSending ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
          </Button>
        </div>
        <p className="mt-2 text-center text-[11px] text-slate-400">
          Answers are generated from retrieved PDF sections. Verify important details.
        </p>
      </form>
    </div>
  );
};
export default ChatComponent;
