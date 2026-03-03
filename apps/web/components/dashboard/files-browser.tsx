'use client';

import { useState, useCallback, useMemo } from 'react';
import {
  Search,
  LayoutGrid,
  List,
  Upload,
  FileText,
  FileVideo,
  FileArchive,
  File,
  MoreVertical,
  Download,
  Trash2,
  X,
  Copy,
  Check,
  ImageIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface FileItem {
  id: string;
  key: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  cdnUrl: string;
  createdAt: string;
}

type FileFilter = 'all' | 'images' | 'videos' | 'documents' | 'other';
type ViewMode = 'grid' | 'list';

const MOCK_FILES: FileItem[] = [
  { id: '1', key: 'hero-banner.jpg', originalName: 'hero-banner.jpg', mimeType: 'image/jpeg', sizeBytes: 245_000, cdnUrl: 'https://cdn.uploadkit.io/hero-banner.jpg', createdAt: '2025-01-15T10:30:00Z' },
  { id: '2', key: 'logo.png', originalName: 'logo.png', mimeType: 'image/png', sizeBytes: 52_000, cdnUrl: 'https://cdn.uploadkit.io/logo.png', createdAt: '2025-01-14T08:20:00Z' },
  { id: '3', key: 'intro-video.mp4', originalName: 'intro-video.mp4', mimeType: 'video/mp4', sizeBytes: 15_400_000, cdnUrl: 'https://cdn.uploadkit.io/intro-video.mp4', createdAt: '2025-01-13T14:10:00Z' },
  { id: '4', key: 'report.pdf', originalName: 'report.pdf', mimeType: 'application/pdf', sizeBytes: 890_000, cdnUrl: 'https://cdn.uploadkit.io/report.pdf', createdAt: '2025-01-12T09:45:00Z' },
  { id: '5', key: 'archive.zip', originalName: 'archive.zip', mimeType: 'application/zip', sizeBytes: 3_200_000, cdnUrl: 'https://cdn.uploadkit.io/archive.zip', createdAt: '2025-01-11T16:00:00Z' },
  { id: '6', key: 'avatar.webp', originalName: 'avatar.webp', mimeType: 'image/webp', sizeBytes: 34_000, cdnUrl: 'https://cdn.uploadkit.io/avatar.webp', createdAt: '2025-01-10T11:25:00Z' },
];

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getFileCategory(mimeType: string): FileFilter {
  if (mimeType.startsWith('image/')) return 'images';
  if (mimeType.startsWith('video/')) return 'videos';
  if (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('text')) return 'documents';
  return 'other';
}

function getFileIcon(mimeType: string) {
  if (mimeType.startsWith('image/')) return { icon: ImageIcon, color: 'text-sky-400', bg: 'bg-sky-500/10' };
  if (mimeType.startsWith('video/')) return { icon: FileVideo, color: 'text-purple-400', bg: 'bg-purple-500/10' };
  if (mimeType.includes('pdf')) return { icon: FileText, color: 'text-red-400', bg: 'bg-red-500/10' };
  if (mimeType.includes('zip') || mimeType.includes('archive')) return { icon: FileArchive, color: 'text-yellow-400', bg: 'bg-yellow-500/10' };
  return { icon: File, color: 'text-slate-400', bg: 'bg-slate-500/10' };
}

function getTypeBadge(mimeType: string): string {
  const parts = mimeType.split('/');
  return parts[1]?.toUpperCase() ?? mimeType;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [text]);

  return (
    <button onClick={handleCopy} className="text-slate-400 hover:text-white" title="Copy CDN URL">
      {copied ? <Check className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4" />}
    </button>
  );
}

export function FilesBrowser() {
  const [files] = useState<FileItem[]>(MOCK_FILES);
  const [view, setView] = useState<ViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<FileFilter>('all');
  const [selectedFile, setSelectedFile] = useState<FileItem | null>(null);
  const [dragover, setDragover] = useState(false);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  const filteredFiles = useMemo(() => {
    return files.filter((f) => {
      if (filterType !== 'all' && getFileCategory(f.mimeType) !== filterType) return false;
      if (searchQuery && !f.originalName.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });
  }, [files, filterType, searchQuery]);

  const storageUsed = files.reduce((acc, f) => acc + f.sizeBytes, 0);
  const storageLimit = 25 * 1024 * 1024 * 1024; // 25 GB
  const storagePercent = (storageUsed / storageLimit) * 100;

  return (
    <div className="relative">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Files</h1>
          <p className="mt-1 text-sm text-slate-400">Manage your uploaded files</p>
        </div>
      </div>

      {/* Storage bar */}
      <div className="mt-4 rounded-lg border border-slate-800 bg-[#1e293b] p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-slate-400">Storage</span>
          <span className="text-white">{formatBytes(storageUsed)} / 25 GB used</span>
        </div>
        <Progress value={storagePercent} className="mt-2" />
      </div>

      {/* Filter / Search / View Toggle */}
      <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={filterType} onValueChange={(v) => setFilterType(v as FileFilter)}>
          <TabsList>
            <TabsTrigger value="all">All Files</TabsTrigger>
            <TabsTrigger value="images">Images</TabsTrigger>
            <TabsTrigger value="videos">Videos</TabsTrigger>
            <TabsTrigger value="documents">Documents</TabsTrigger>
            <TabsTrigger value="other">Other</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 lg:w-64 lg:flex-initial">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search files..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex rounded-md border border-slate-700">
            <button
              onClick={() => setView('grid')}
              className={cn(
                'rounded-l-md p-2',
                view === 'grid' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              )}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setView('list')}
              className={cn(
                'rounded-r-md p-2',
                view === 'list' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              )}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Drag & drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragover(true); }}
        onDragLeave={() => setDragover(false)}
        onDrop={(e) => { e.preventDefault(); setDragover(false); }}
        className={cn(
          'mt-4 flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 transition-colors',
          dragover
            ? 'border-sky-500 bg-sky-500/5 shadow-[0_0_30px_rgba(14,165,233,0.15)]'
            : 'border-slate-700 hover:border-slate-600'
        )}
      >
        <Upload className={cn('h-8 w-8', dragover ? 'text-sky-500' : 'text-slate-500')} />
        <p className="mt-2 text-sm text-slate-400">Drop files to upload</p>
        <p className="mt-1 text-xs text-slate-500">or click to browse</p>
      </div>

      {/* Files display */}
      {filteredFiles.length === 0 ? (
        <div className="mt-8 flex flex-col items-center justify-center py-12 text-center">
          <File className="h-12 w-12 text-slate-600" />
          <p className="mt-4 text-lg font-medium text-white">No files found</p>
          <p className="mt-1 text-sm text-slate-400">
            {searchQuery ? 'Try a different search term' : 'Upload files to get started'}
          </p>
        </div>
      ) : view === 'grid' ? (
        /* Grid view */
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredFiles.map((file) => {
            const { icon: FileIcon, color, bg } = getFileIcon(file.mimeType);
            const isImage = file.mimeType.startsWith('image/');
            return (
              <div
                key={file.id}
                onClick={() => setSelectedFile(file)}
                className="group cursor-pointer rounded-lg border border-slate-800 bg-[#1e293b] transition-colors hover:border-slate-700"
              >
                {/* Thumbnail / Icon */}
                <div className={cn('flex h-36 items-center justify-center rounded-t-lg', isImage ? 'bg-slate-800' : bg)}>
                  {isImage ? (
                    <img
                      src={file.cdnUrl}
                      alt={file.originalName}
                      className="h-full w-full rounded-t-lg object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <FileIcon className={cn('h-10 w-10', color)} />
                      <span className={cn('text-xs font-medium', color)}>{getTypeBadge(file.mimeType)}</span>
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="p-3">
                  <p className="w-full truncate text-sm font-medium text-white">{file.originalName}</p>
                  <p className="mt-1 text-xs text-slate-400">{formatBytes(file.sizeBytes)}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 gap-1 px-2 text-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigator.clipboard.writeText(file.cdnUrl);
                      }}
                    >
                      <Copy className="h-3 w-3" />
                      Copy CDN URL
                    </Button>
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuOpenId(menuOpenId === file.id ? null : file.id);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-white"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                      {menuOpenId === file.id && (
                        <div className="absolute right-0 z-10 mt-1 w-36 rounded-md border border-slate-700 bg-slate-800 py-1 shadow-lg">
                          <button className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700">
                            <Download className="h-4 w-4" /> Download
                          </button>
                          <button className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-slate-700">
                            <Trash2 className="h-4 w-4" /> Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List view */
        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-800">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-[#1e293b]">
                <th className="px-4 py-3 text-left font-medium text-slate-400">Name</th>
                <th className="px-4 py-3 text-left font-medium text-slate-400">Size</th>
                <th className="px-4 py-3 text-left font-medium text-slate-400">Type</th>
                <th className="px-4 py-3 text-left font-medium text-slate-400">CDN URL</th>
                <th className="px-4 py-3 text-left font-medium text-slate-400">Date</th>
                <th className="px-4 py-3 text-left font-medium text-slate-400">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredFiles.map((file) => {
                const { icon: FileIcon, color } = getFileIcon(file.mimeType);
                return (
                  <tr
                    key={file.id}
                    onClick={() => setSelectedFile(file)}
                    className="cursor-pointer border-b border-slate-800 transition-colors hover:bg-slate-800/50"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <FileIcon className={cn('h-4 w-4 shrink-0', color)} />
                        <span className="max-w-[200px] truncate text-white">{file.originalName}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-400">{formatBytes(file.sizeBytes)}</td>
                    <td className="px-4 py-3">
                      <Badge variant="secondary">{getTypeBadge(file.mimeType)}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="max-w-[180px] truncate text-slate-400">{file.cdnUrl}</span>
                        <CopyButton text={file.cdnUrl} />
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-400">{formatDate(file.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-white">
                          <Download className="h-4 w-4" />
                        </button>
                        <button className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-red-400">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Side panel */}
      {selectedFile && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/50"
            onClick={() => setSelectedFile(null)}
          />
          <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md overflow-y-auto border-l border-slate-800 bg-[#0f172a] p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">File Details</h2>
              <button
                onClick={() => setSelectedFile(null)}
                className="rounded p-1 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Preview */}
            <div className="mt-6">
              {selectedFile.mimeType.startsWith('image/') ? (
                <img
                  src={selectedFile.cdnUrl}
                  alt={selectedFile.originalName}
                  className="w-full rounded-lg bg-slate-800 object-contain"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-48 items-center justify-center rounded-lg bg-slate-800">
                  {(() => {
                    const { icon: FileIcon, color } = getFileIcon(selectedFile.mimeType);
                    return <FileIcon className={cn('h-16 w-16', color)} />;
                  })()}
                </div>
              )}
            </div>

            {/* Details */}
            <div className="mt-6 space-y-4">
              <div>
                <p className="text-xs text-slate-400">Name</p>
                <p className="mt-1 text-sm text-white">{selectedFile.originalName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Size</p>
                <p className="mt-1 text-sm text-white">{formatBytes(selectedFile.sizeBytes)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Type</p>
                <p className="mt-1 text-sm text-white">{selectedFile.mimeType}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Uploaded</p>
                <p className="mt-1 text-sm text-white">{formatDate(selectedFile.createdAt)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">CDN URL</p>
                <div className="mt-1 flex items-center gap-2">
                  <code className="flex-1 truncate rounded bg-slate-800 px-2 py-1 text-xs text-sky-400">
                    {selectedFile.cdnUrl}
                  </code>
                  <CopyButton text={selectedFile.cdnUrl} />
                </div>
              </div>
            </div>

            {/* Delete */}
            <div className="mt-8">
              <Button variant="destructive" className="w-full">
                <Trash2 className="mr-2 h-4 w-4" />
                Delete File
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
