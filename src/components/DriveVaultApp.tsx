import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  FolderInput,
  HardDrive,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  createDriveFile,
  deleteDriveFile,
  listDriveFiles,
  readDriveFileText,
  updateDriveFileContent,
  type DriveFileItem,
} from '../lib/drive.ts';
import { authFetch } from '../lib/firebase.ts';

interface DriveVaultAppProps {
  user: User | null;
  accessToken: string | null;
  onSignIn: () => Promise<void>;
  onIngestSuccess?: () => void;
}

export function GoogleSignInButton({
  onClick,
  loading,
  label = 'Sign in with Google',
}: {
  onClick: () => void;
  loading?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      className="inline-flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg bg-[#1A1328] hover:bg-[#241A38] border border-[#4B3573] text-sm font-medium text-[#F5EEFC] transition-colors disabled:opacity-50"
    >
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#EA4335"
          d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.19-2.08H12z"
        />
        <path
          fill="#34A853"
          d="M12 22c2.7 0 4.96-.9 6.62-2.42l-3.3-2.56c-.91.61-2.08.98-3.32.98-2.56 0-4.73-1.73-5.5-4.05H3.09v2.64C4.74 19.86 8.11 22 12 22z"
        />
        <path
          fill="#FBBC05"
          d="M6.5 13.95A5.98 5.98 0 0 1 6.18 12c0-.68.12-1.33.32-1.95V7.41H3.09A9.98 9.98 0 0 0 2 12c0 1.61.39 3.14 1.09 4.59l3.41-2.64z"
        />
        <path
          fill="#4285F4"
          d="M12 6c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.95 2.99 14.7 2 12 2 8.11 2 4.74 4.14 3.09 7.41l3.41 2.64C7.27 7.73 9.44 6 12 6z"
        />
      </svg>
      <span>{loading ? 'Connecting...' : label}</span>
    </button>
  );
}

export function DriveVaultApp({
  user,
  accessToken,
  onSignIn,
  onIngestSuccess,
}: DriveVaultAppProps) {
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<DriveFileItem | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [loadingContent, setLoadingContent] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Create new file form
  const [showCreate, setShowCreate] = useState(false);
  const [newFileName, setNewFileName] = useState('automind-research-note.txt');
  const [newFileContent, setNewFileContent] = useState('');

  // Mandatory explicit confirmation modal for Update or Delete in Drive
  const [pendingAction, setPendingAction] = useState<
    | { type: 'update'; file: DriveFileItem; content: string }
    | { type: 'delete'; file: DriveFileItem }
    | null
  >(null);
  const [executingAction, setExecutingAction] = useState(false);

  const loadFiles = useCallback(
    async (queryStr?: string) => {
      if (!accessToken) return;
      setLoading(true);
      setError(null);
      try {
        const list = await listDriveFiles(accessToken, queryStr ?? searchQuery);
        setFiles(list);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load Google Drive files.');
      } finally {
        setLoading(false);
      }
    },
    [accessToken, searchQuery]
  );

  useEffect(() => {
    if (accessToken) {
      void loadFiles('');
    }
  }, [accessToken, loadFiles]);

  const handleSelectFile = async (file: DriveFileItem) => {
    if (!accessToken) return;
    setSelectedFile(file);
    setLoadingContent(true);
    setError(null);
    try {
      const text = await readDriveFileText(accessToken, file.id, file.mimeType);
      setFileContent(text);
    } catch (err) {
      setFileContent('');
      setError(err instanceof Error ? err.message : 'Could not read file content.');
    } finally {
      setLoadingContent(false);
    }
  };

  const handleCreateFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !newFileName.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const created = await createDriveFile(accessToken, {
        name: newFileName.trim(),
        content: newFileContent,
      });
      setShowCreate(false);
      setNewFileContent('');
      setNotice(`Created "${created.name}" in Google Drive.`);
      await loadFiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmPendingAction = async () => {
    if (!accessToken || !pendingAction) return;
    setExecutingAction(true);
    setError(null);
    try {
      if (pendingAction.type === 'update') {
        await updateDriveFileContent(
          accessToken,
          pendingAction.file.id,
          pendingAction.content,
          pendingAction.file.mimeType.startsWith('application/vnd.google-apps.')
            ? 'text/plain'
            : pendingAction.file.mimeType || 'text/plain'
        );
        setNotice(`Updated "${pendingAction.file.name}" in Google Drive.`);
      } else {
        await deleteDriveFile(accessToken, pendingAction.file.id);
        setNotice(`Deleted "${pendingAction.file.name}" from Google Drive.`);
        if (selectedFile?.id === pendingAction.file.id) {
          setSelectedFile(null);
          setFileContent('');
        }
      }
      setPendingAction(null);
      await loadFiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setExecutingAction(false);
    }
  };

  const handleIngestSelected = async () => {
    if (!selectedFile) return;
    const res = await authFetch('/api/runtime/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: selectedFile.name.replace(/\.[^.]+$/, ''),
        files: [{ path: selectedFile.name, content: fileContent }],
      }),
    });
    if (res.ok) {
      setNotice(`Ingested "${selectedFile.name}" into AutoMind's native runtime.`);
      onIngestSuccess?.();
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0E0A17] text-[#F4EEFA] relative">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#2E2146] bg-[#140E21]">
        <div>
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[#E0AAFF]" />
            <h2 className="text-base font-semibold text-[#F7F1FC]">Google Drive Vault</h2>
          </div>
          <p className="text-xs text-[#A592BA]">
            Browse, edit, archive, and ingest documents directly from your connected Google Drive
          </p>
        </div>

        {accessToken && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#7B2CBF] hover:bg-[#9333EA] text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              New Drive File
            </button>
            <button
              type="button"
              onClick={() => void loadFiles()}
              className="p-1.5 rounded-lg bg-[#1D1430] hover:bg-[#2A1D43] text-[#C8B4DC] border border-[#332450]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        )}
      </div>

      {!user || !accessToken ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#1D1331] border border-[#3D2A60] flex items-center justify-center">
            <HardDrive className="w-7 h-7 text-[#C084FC]" />
          </div>
          <div className="max-w-md space-y-1.5">
            <h3 className="text-base font-semibold text-[#F6EFFC]">
              {user ? 'Reconnect Google Drive Session' : 'Connect your Google Drive'}
            </h3>
            <p className="text-xs text-[#B5A0CB] leading-relaxed">
              {user
                ? 'For your security, OAuth access tokens stay strictly in memory for the current session. Sign in again to resume Google Drive file access.'
                : 'Sign in with Google to view, edit, create, and ingest files from Google Drive directly inside AutoMind.'}
            </p>
          </div>
          <GoogleSignInButton onClick={() => void onSignIn()} label="Sign in with Google" />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* File list sidebar */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#2A1E40] flex flex-col lg:overflow-hidden">
            <div className="p-3 border-b border-[#2A1E40] flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8E7AA6] absolute left-3 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void loadFiles(searchQuery);
                  }}
                  placeholder="Search Drive files..."
                  className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-[#140E21] border border-[#31224D] text-sm text-[#F4EEFA]"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadFiles(searchQuery)}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#23173B] text-sm font-medium text-[#DFC8F7] border border-[#3B285C]"
              >
                Find
              </button>
            </div>

            {showCreate && (
              <form
                onSubmit={handleCreateFile}
                className="p-3 border-b border-[#2A1E40] bg-[#161026] space-y-2"
              >
                <input
                  type="text"
                  required
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  placeholder="Filename (e.g. lab-notes.txt)"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA]"
                />
                <textarea
                  rows={3}
                  value={newFileContent}
                  onChange={(e) => setNewFileContent(e.target.value)}
                  placeholder="File content..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#0F0A1A] border border-[#31224D] text-xs text-[#F4EEFA]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="px-2.5 py-1 rounded text-xs text-[#A592BA]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1 rounded bg-[#7B2CBF] text-xs font-medium text-white"
                  >
                    Upload to Drive
                  </button>
                </div>
              </form>
            )}

            <div className="flex-1 overflow-y-auto divide-y divide-[#231836]">
              {files.length === 0 && !loading && (
                <div className="p-5 text-xs text-[#A592BA]">No matching files found in Google Drive.</div>
              )}
              {files.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => void handleSelectFile(f)}
                  className={`w-full text-left px-4 py-3 transition-colors flex items-start gap-2.5 ${
                    selectedFile?.id === f.id ? 'bg-[#1F1534]' : 'hover:bg-[#161026]'
                  }`}
                >
                  <FileText className="w-4 h-4 text-[#C084FC] shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[#F5EEFC] truncate">{f.name}</p>
                    <p className="text-[11px] text-[#9480AD] truncate mt-0.5">
                      {f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString() : 'Drive document'}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right editor / inspector */}
          <div className="lg:col-span-7 flex flex-col lg:overflow-hidden min-h-[360px] p-4 space-y-3">
            {error && (
              <div className="p-3 rounded-lg bg-[#2C1823] border border-[#6E3452] text-xs text-[#F5B8D0]">
                {error}
              </div>
            )}
            {notice && (
              <div className="p-3 rounded-lg bg-[#122D26] border border-[#2C6151] text-xs text-[#6EE7B7] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{notice}</span>
              </div>
            )}

            {!selectedFile ? (
              <div className="flex-1 flex items-center justify-center text-xs text-[#9E8AB5]">
                Select a file from your Google Drive to inspect, edit, or ingest into AutoMind.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#2A1E40]">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[#F6EFFC] truncate">{selectedFile.name}</h3>
                    <p className="text-[11px] text-[#9E8AB5]">{selectedFile.mimeType}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleIngestSelected()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#24173B] hover:bg-[#322152] text-[#E6D4FA] border border-[#3E2B61]"
                    >
                      <FolderInput className="w-3.5 h-3.5" />
                      Ingest
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingAction({ type: 'update', file: selectedFile, content: fileContent })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[#7B2CBF] hover:bg-[#9333EA] text-white"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save to Drive
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingAction({ type: 'delete', file: selectedFile })}
                      className="p-1.5 rounded-lg bg-[#2A1624] hover:bg-[#3F1F35] text-[#F2A7C5] border border-[#5C2B46]"
                      title="Delete file from Google Drive"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {loadingContent ? (
                  <div className="flex-1 flex items-center justify-center text-xs text-[#A592BA]">
                    Loading file content...
                  </div>
                ) : (
                  <textarea
                    value={fileContent}
                    onChange={(e) => setFileContent(e.target.value)}
                    className="flex-1 w-full p-3.5 rounded-xl bg-[#120D1E] border border-[#31224D] font-mono text-xs leading-relaxed text-[#EFE5FA] focus:outline-none focus:border-[#A855F7]"
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Mandatory explicit confirmation dialog for Drive Update or Delete */}
      {pendingAction && (
        <div className="absolute inset-0 z-30 bg-[#07050C]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#161026] border border-[#4A3472] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#E8B89A] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-[#F7F1FC]">
                  {pendingAction.type === 'delete'
                    ? 'Confirm Google Drive Deletion'
                    : 'Confirm Google Drive File Update'}
                </h3>
                <p className="text-xs text-[#C8B4DC] mt-1 leading-relaxed">
                  {pendingAction.type === 'delete'
                    ? `Are you sure you want to permanently remove "${pendingAction.file.name}" from your Google Drive?`
                    : `Save your edited content directly back to "${pendingAction.file.name}" in Google Drive?`}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={executingAction}
                onClick={() => setPendingAction(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs bg-[#211635] text-[#DFC8F7] border border-[#392759]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={executingAction}
                onClick={() => void handleConfirmPendingAction()}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium text-white ${
                  pendingAction.type === 'delete'
                    ? 'bg-[#9D2A58] hover:bg-[#B83268]'
                    : 'bg-[#7B2CBF] hover:bg-[#9333EA]'
                }`}
              >
                {executingAction
                  ? 'Applying...'
                  : pendingAction.type === 'delete'
                  ? 'Yes, Delete File'
                  : 'Yes, Update File'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
