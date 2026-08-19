'use client';
import * as React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  LoaderCircle,
  UploadCloud,
} from 'lucide-react';
import { ingestPdf } from '@/app/actions/pdf';

const FileUploadComponent: React.FC<{
  onUploaded: (documentId: string) => void;
  compact?: boolean;
}> = ({ onUploaded, compact = false }) => {
  const [status, setStatus] = React.useState<
    'idle' | 'uploading' | 'success' | 'error'
  >('idle');
  const [message, setMessage] = React.useState('');
  const [fileName, setFileName] = React.useState('');
  const [isDragging, setIsDragging] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const uploadFile = async (file: File) => {
    try {
      setFileName(file.name);
      setStatus('uploading');
      setMessage('Reading and indexing your document...');

      const formData = new FormData();
      formData.append('pdf', file);
      const result = await ingestPdf(formData);

      if (!result.success) throw new Error(result.message);

      onUploaded(result.data.documentId);
      setStatus('success');
      setMessage(`${result.data.chunks} sections indexed and ready to search.`);
    } catch (error) {
      setStatus('error');
      setMessage(
        error instanceof Error ? error.message : 'The PDF upload failed.',
      );
    }
  };

  const handleFiles = (files: FileList | null) => {
    const file = files?.item(0);
    if (file) void uploadFile(file);
  };

  const statusIcon = {
    idle: <FileText className="size-5" />,
    uploading: <LoaderCircle className="size-5 animate-spin" />,
    success: <CheckCircle2 className="size-5" />,
    error: <AlertCircle className="size-5" />,
  }[status];

  if (compact) {
    return (
      <div className="flex items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="sr-only"
          onChange={(event) => handleFiles(event.target.files)}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={status === 'uploading'}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-wait disabled:opacity-60"
        >
          {status === 'uploading' ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <UploadCloud className="size-4" />
          )}
          {fileName ? 'Replace PDF' : 'Upload PDF'}
        </button>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-700">
            {fileName || 'No document selected'}
          </p>
          {message && (
            <p
              className={`truncate text-xs ${status === 'error' ? 'text-red-600' : 'text-slate-500'}`}
            >
              {message}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="sr-only"
        onChange={(event) => handleFiles(event.target.files)}
      />
      <button
        type="button"
        disabled={status === 'uploading'}
        onClick={() => inputRef.current?.click()}
        onDragEnter={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          handleFiles(event.dataTransfer.files);
        }}
        className={`group flex w-full flex-col items-center rounded-2xl border-2 border-dashed px-5 py-9 text-center transition ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50'
            : 'border-slate-200 bg-slate-50/70 hover:border-indigo-300 hover:bg-indigo-50/40'
        } disabled:cursor-wait disabled:opacity-70`}
      >
        <span className="flex size-12 items-center justify-center rounded-2xl bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200 transition group-hover:-translate-y-0.5 group-hover:shadow-md">
          {status === 'uploading' ? (
            <LoaderCircle className="size-6 animate-spin" />
          ) : (
            <UploadCloud className="size-6" />
          )}
        </span>
        <span className="mt-4 text-sm font-semibold text-slate-800">
          {fileName ? 'Choose another PDF' : 'Drop your PDF here'}
        </span>
        <span className="mt-1 text-xs text-slate-500">
          or click to browse · max 10 MB
        </span>
      </button>

      {message && (
        <div
          className={`flex items-start gap-3 rounded-xl border p-3 ${
            status === 'error'
              ? 'border-red-100 bg-red-50 text-red-700'
              : status === 'success'
                ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 bg-white text-slate-600'
          }`}
        >
          <span className="mt-0.5 shrink-0">{statusIcon}</span>
          <div className="min-w-0">
            {fileName && (
              <p className="truncate text-sm font-semibold">{fileName}</p>
            )}
            <p className="mt-0.5 text-xs leading-5" role="status">
              {message}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default FileUploadComponent;
