import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Loader2,
  LogOut,
  MailPlus,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_EXTERNAL_GMAIL,
  MailAttachment,
  OWNER_ALIAS_EMAIL,
  OWNER_EMAIL,
} from '../shared/msndigital';
import {
  createDriveFolder,
  downloadDriveFileBlob,
  DriveAboutInfo,
  DriveActivityEntry,
  DriveFileItem,
  driveFileToMailAttachment,
  fetchDriveAbout,
  listDriveActivity,
  listDriveFiles,
  renameDriveFile,
  trashDriveFile,
  uploadFileToDrive,
} from '../utils/driveClient';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GoogleDrivePanelProps {
  accountEmail: string;
  googleConnected: boolean;
  googleAccessToken: string | null;
  googleUserEmail: string | null;
  googleLoggingIn: boolean;
  googleAuthError: string | null;
  onConnectGoogle: (loginHint?: string) => Promise<void>;
  onDisconnectGoogle: () => Promise<void>;
  onAttachDriveFileToCompose: (attachment: MailAttachment, fileName: string) => void;
  onSessionExpired: () => void;
}

type PendingDriveMutation =
  | { type: 'upload'; file: File }
  | { type: 'create_folder'; name: string }
  | { type: 'rename'; file: DriveFileItem; newName: string }
  | { type: 'trash'; file: DriveFileItem };

function formatBytes(raw?: string): string {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return '—';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${Math.round(num / 1024)} KB`;
  if (num < 1024 * 1024 * 1024) return `${(num / (1024 * 1024)).toFixed(1)} MB`;
  return `${(num / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function getFriendlyMimeLabel(mimeType: string): string {
  if (mimeType === 'application/vnd.google-apps.folder') return 'Carpeta';
  if (mimeType === 'application/vnd.google-apps.document') return 'Google Docs';
  if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'Google Sheets';
  if (mimeType === 'application/vnd.google-apps.presentation') return 'Google Slides';
  if (mimeType.startsWith('image/')) return 'Imagen';
  if (mimeType.startsWith('video/')) return 'Video';
  if (mimeType === 'application/pdf') return 'PDF';
  return 'Archivo';
}

export function GoogleDrivePanel({
  accountEmail,
  googleConnected,
  googleAccessToken,
  googleUserEmail,
  googleLoggingIn,
  googleAuthError,
  onConnectGoogle,
  onDisconnectGoogle,
  onAttachDriveFileToCompose,
  onSessionExpired,
}: GoogleDrivePanelProps) {
  const [about, setAbout] = useState<DriveAboutInfo | null>(null);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [activities, setActivities] = useState<DriveActivityEntry[]>([]);
  const [showActivity, setShowActivity] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'folders' | 'files'>('all');
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [busyFileId, setBusyFileId] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveStatus, setDriveStatus] = useState<string | null>(null);

  // Create folder / rename prompts
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renameTarget, setRenameTarget] = useState<DriveFileItem | null>(null);
  const [renameValue, setRenameValue] = useState('');

  // Mandatory explicit confirmation state before mutating/deleting Drive items
  const [pendingMutation, setPendingMutation] =
    useState<PendingDriveMutation | null>(null);
  const [executingMutation, setExecutingMutation] = useState(false);

  const loadDriveData = useCallback(
    async (query?: string, mode: 'all' | 'folders' | 'files' = filterMode) => {
      if (!googleAccessToken) return;
      setLoadingDrive(true);
      setDriveError(null);
      try {
        const [aboutInfo, fileItems, recentActivity] = await Promise.all([
          fetchDriveAbout(googleAccessToken),
          listDriveFiles(googleAccessToken, {
            searchQuery: query,
            filterMode: mode,
            pageSize: 30,
          }),
          listDriveActivity(googleAccessToken, 8),
        ]);
        setAbout(aboutInfo);
        setFiles(fileItems);
        setActivities(recentActivity);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'No se pudo cargar Google Drive.';
        setDriveError(msg);
        if (msg.includes('expiró')) {
          onSessionExpired();
        }
      } finally {
        setLoadingDrive(false);
      }
    },
    [filterMode, googleAccessToken, onSessionExpired],
  );

  useEffect(() => {
    if (googleConnected && googleAccessToken) {
      void loadDriveData();
    } else {
      setAbout(null);
      setFiles([]);
      setActivities([]);
    }
  }, [googleConnected, googleAccessToken, loadDriveData]);

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void loadDriveData(searchInput, filterMode);
  };

  const handleFileInputSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDriveError(null);
    setPendingMutation({ type: 'upload', file });
  };

  const handleCreateFolderSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const clean = newFolderName.trim();
    if (!clean) {
      setDriveError('Ingresa un nombre para la nueva carpeta.');
      return;
    }
    setDriveError(null);
    setPendingMutation({ type: 'create_folder', name: clean });
  };

  const handleRenameSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!renameTarget) return;
    const clean = renameValue.trim();
    if (!clean) {
      setDriveError('El nombre del archivo no puede quedar vacío.');
      return;
    }
    setDriveError(null);
    setPendingMutation({ type: 'rename', file: renameTarget, newName: clean });
  };

  const handleConfirmMutation = async () => {
    if (!pendingMutation || !googleAccessToken) return;
    setExecutingMutation(true);
    setDriveError(null);
    setDriveStatus(null);

    try {
      if (pendingMutation.type === 'upload') {
        const created = await uploadFileToDrive(
          googleAccessToken,
          pendingMutation.file,
        );
        setDriveStatus(
          `Archivo "${created.name}" subido correctamente a Google Drive.`,
        );
      } else if (pendingMutation.type === 'create_folder') {
        const created = await createDriveFolder(
          googleAccessToken,
          pendingMutation.name,
        );
        setNewFolderOpen(false);
        setNewFolderName('');
        setDriveStatus(`Carpeta "${created.name}" creada en Google Drive.`);
      } else if (pendingMutation.type === 'rename') {
        const updated = await renameDriveFile(
          googleAccessToken,
          pendingMutation.file.id,
          pendingMutation.newName,
        );
        setRenameTarget(null);
        setRenameValue('');
        setDriveStatus(`Elemento renombrado a "${updated.name}".`);
      } else if (pendingMutation.type === 'trash') {
        await trashDriveFile(googleAccessToken, pendingMutation.file.id);
        setDriveStatus(
          `"${pendingMutation.file.name}" movido a la papelera de Google Drive.`,
        );
      }
      setPendingMutation(null);
      await loadDriveData(searchInput, filterMode);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo completar la operación en Google Drive.';
      setDriveError(msg);
      if (msg.includes('expiró')) {
        onSessionExpired();
      }
      setPendingMutation(null);
    } finally {
      setExecutingMutation(false);
    }
  };

  const handleDownloadFile = async (file: DriveFileItem) => {
    if (!googleAccessToken) return;
    setBusyFileId(file.id);
    setDriveError(null);
    try {
      const { blob, fileName } = await downloadDriveFileBlob(
        googleAccessToken,
        file,
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setDriveError(
        err instanceof Error
          ? err.message
          : `No se pudo descargar "${file.name}".`,
      );
    } finally {
      setBusyFileId(null);
    }
  };

  const handleAttachToEmail = async (file: DriveFileItem) => {
    if (!googleAccessToken) return;
    setBusyFileId(file.id);
    setDriveError(null);
    try {
      const attachment = await driveFileToMailAttachment(googleAccessToken, file);
      onAttachDriveFileToCompose(attachment, attachment.name);
    } catch (err) {
      setDriveError(
        err instanceof Error
          ? err.message
          : `No se pudo adjuntar "${file.name}" al correo.`,
      );
    } finally {
      setBusyFileId(null);
    }
  };

  const isOwnerSession = accountEmail.toLowerCase() === OWNER_EMAIL.toLowerCase();
  const activeGoogleEmail =
    about?.user?.emailAddress || googleUserEmail || '';

  return (
    <div className="space-y-5">
      {/* Header & Google Workspace Auth Card */}
      <div className="bg-slate-950/85 backdrop-blur-md border border-slate-800/90 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <h1 className="text-base sm:text-lg font-semibold text-white flex items-center gap-2">
              <HardDrive className="h-5 w-5 text-cyan-400" aria-hidden="true" />
              Google Drive conectado a MSNcorreodigital
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
              Explora, sube, organiza y adjunta archivos de Google Drive en correos
              desde <span className="font-mono text-emerald-300">{accountEmail}</span>
              {isOwnerSession && (
                <>
                  {' '}
                  (<span className="font-mono text-cyan-300">{OWNER_ALIAS_EMAIL}</span>)
                </>
              )}
              .
            </p>
          </div>

          {googleConnected && activeGoogleEmail && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/50 text-xs text-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span className="font-mono">{activeGoogleEmail}</span>
              </div>
              <button
                type="button"
                onClick={() => void onDisconnectGoogle()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 border border-slate-700 hover:bg-slate-900 rounded-md transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Desconectar Google
              </button>
            </div>
          )}
        </div>

        {!googleConnected ? (
          <div className="rounded-lg border border-cyan-500/30 bg-slate-900/75 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-white">
                Conecta tu cuenta de Google Drive
              </p>
              <p className="text-xs text-slate-300 leading-relaxed max-w-xl">
                Autoriza el acceso con tu cuenta de Google (por ejemplo{' '}
                <span className="font-mono text-cyan-300">{DEFAULT_EXTERNAL_GMAIL}</span>)
                para consultar archivos, subir documentos, crear carpetas y adjuntarlos en tus correos.
              </p>
              {googleAuthError && (
                <p role="alert" className="text-xs text-rose-400 pt-1">
                  {googleAuthError}
                </p>
              )}
            </div>

            <div className="shrink-0">
              <GoogleSignInButton
                onClick={() => void onConnectGoogle(DEFAULT_EXTERNAL_GMAIL)}
                disabled={googleLoggingIn}
                label={googleLoggingIn ? 'Conectando...' : 'Sign in with Google'}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 rounded-md cursor-pointer transition-all">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Subir archivo a Drive
                <input
                  type="file"
                  onChange={handleFileInputSelect}
                  className="sr-only"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setNewFolderOpen((prev) => !prev);
                  setDriveError(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-cyan-200 border border-cyan-500/40 bg-slate-900/80 hover:bg-slate-800 rounded-md transition-colors"
              >
                <FolderPlus className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                Nueva carpeta
              </button>

              <button
                type="button"
                onClick={() => setShowActivity((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 border border-slate-700 bg-slate-900/80 hover:bg-slate-800 rounded-md transition-colors"
              >
                <Activity className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                {showActivity ? 'Ocultar actividad' : `Actividad (${activities.length})`}
              </button>
            </div>

            <div className="flex items-center gap-3">
              {about?.storageQuota?.usage && (
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  Uso: {formatBytes(about.storageQuota.usage)}
                  {about.storageQuota.limit
                    ? ` / ${formatBytes(about.storageQuota.limit)}`
                    : ''}
                </span>
              )}
              <button
                type="button"
                onClick={() => void loadDriveData(searchInput, filterMode)}
                disabled={loadingDrive}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 border border-slate-700 bg-slate-900/90 hover:bg-slate-800 rounded-md disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-cyan-400 ${loadingDrive ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Actualizar
              </button>
            </div>
          </div>
        )}

        {googleConnected && newFolderOpen && (
          <form
            onSubmit={handleCreateFolderSubmit}
            className="rounded-md border border-slate-800 bg-slate-900/80 p-3 flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Nombre de la nueva carpeta..."
              maxLength={120}
              className="flex-1 min-w-[200px] rounded-md border border-slate-700 bg-slate-950/90 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md"
            >
              Crear carpeta
            </button>
            <button
              type="button"
              onClick={() => {
                setNewFolderOpen(false);
                setNewFolderName('');
              }}
              className="px-3 py-1.5 text-xs text-slate-300 border border-slate-700 rounded-md hover:bg-slate-800"
            >
              Cancelar
            </button>
          </form>
        )}
      </div>

      {driveStatus && (
        <div
          role="status"
          className="rounded-md border border-emerald-500/40 bg-emerald-950/70 px-4 py-2.5 text-xs text-emerald-100 flex items-center justify-between gap-3"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
            {driveStatus}
          </span>
          <button
            type="button"
            onClick={() => setDriveStatus(null)}
            className="text-slate-300 hover:text-white"
          >
            Ocultar
          </button>
        </div>
      )}

      {driveError && (
        <div
          role="alert"
          className="rounded-md border border-rose-500/40 bg-rose-950/70 px-4 py-2.5 text-xs text-rose-100 flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" aria-hidden="true" />
          <span>{driveError}</span>
        </div>
      )}

      {/* Recent Drive Activity Panel */}
      {googleConnected && showActivity && (
        <div className="bg-slate-950/82 backdrop-blur-md border border-slate-800/90 rounded-lg p-4 space-y-2.5">
          <h2 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
            Actividad reciente en Google Drive
          </h2>
          {activities.length === 0 ? (
            <p className="text-xs text-slate-400">
              No hay actividad reciente disponible para mostrar.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {activities.map((item, idx) => (
                <div
                  key={`${item.targetTitle}-${idx}`}
                  className="py-2 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-emerald-300">
                      {item.primaryAction}
                    </span>{' '}
                    <span className="text-slate-200 truncate">
                      {item.targetTitle}
                    </span>
                  </div>
                  {item.timestamp && (
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      {new Date(item.timestamp).toLocaleString()}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Files Browser */}
      {googleConnected && (
        <div className="bg-slate-950/82 backdrop-blur-md border border-slate-800/90 rounded-lg overflow-hidden">
          <div className="p-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center gap-2 flex-1 max-w-md"
            >
              <div className="relative flex-1">
                <Search
                  className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Buscar archivos o carpetas en Google Drive..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-700 bg-slate-900/90 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loadingDrive}
                className="px-3 py-1.5 text-xs font-medium text-cyan-200 border border-slate-700 bg-slate-900 hover:bg-slate-800 rounded-md"
              >
                Buscar
              </button>
            </form>

            <div className="flex items-center gap-1 p-1 bg-slate-900/90 border border-slate-800 rounded-md">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'folders', label: 'Carpetas' },
                  { id: 'files', label: 'Archivos' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFilterMode(tab.id);
                    void loadDriveData(searchInput, tab.id);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                    filterMode === tab.id
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {renameTarget && (
            <form
              onSubmit={handleRenameSubmit}
              className="p-3 border-b border-slate-800 bg-slate-900/80 flex flex-wrap items-center gap-2"
            >
              <span className="text-xs text-cyan-300 font-medium">
                Renombrar "{renameTarget.name}":
              </span>
              <input
                type="text"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                maxLength={160}
                className="flex-1 min-w-[200px] rounded-md border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md"
              >
                Continuar
              </button>
              <button
                type="button"
                onClick={() => {
                  setRenameTarget(null);
                  setRenameValue('');
                }}
                className="px-3 py-1.5 text-xs text-slate-300 border border-slate-700 rounded-md hover:bg-slate-800"
              >
                Cancelar
              </button>
            </form>
          )}

          {loadingDrive ? (
            <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-cyan-400" aria-hidden="true" />
              Cargando archivos desde Google Drive...
            </div>
          ) : files.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              No se encontraron elementos en Google Drive para esta búsqueda.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {files.map((file) => {
                const isFolder =
                  file.mimeType === 'application/vnd.google-apps.folder';
                const isBusy = busyFileId === file.id;

                return (
                  <div
                    key={file.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-900/55 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-md border border-slate-800 bg-slate-900 flex items-center justify-center shrink-0">
                        {isFolder ? (
                          <Folder className="h-4 w-4 text-amber-300" aria-hidden="true" />
                        ) : (
                          <FileText className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-medium text-white truncate">
                          {file.name}
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono flex flex-wrap items-center gap-2">
                          <span>{getFriendlyMimeLabel(file.mimeType)}</span>
                          {!isFolder && file.size && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {formatBytes(file.size)}
                              </span>
                            </>
                          )}
                          {file.modifiedTime && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {new Date(file.modifiedTime).toLocaleDateString()}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {!isFolder && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleAttachToEmail(file)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-200 border border-emerald-500/40 bg-emerald-950/40 hover:bg-emerald-900/60 rounded-md disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <MailPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          Adjuntar al correo
                        </button>
                      )}

                      {!isFolder && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDownloadFile(file)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-200 border border-slate-700 bg-slate-900 hover:bg-slate-800 rounded-md disabled:opacity-50"
                        >
                          <Download className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                          Descargar
                        </button>
                      )}

                      {file.webViewLink && (
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-cyan-300 border border-slate-700 bg-slate-900 hover:bg-slate-800 rounded-md"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          Abrir
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setRenameTarget(file);
                          setRenameValue(file.name);
                          setDriveError(null);
                        }}
                        aria-label={`Renombrar ${file.name}`}
                        className="p-1.5 text-slate-400 hover:text-cyan-300 rounded hover:bg-slate-800"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setPendingMutation({ type: 'trash', file })
                        }
                        aria-label={`Mover a papelera ${file.name}`}
                        className="p-1.5 text-slate-400 hover:text-rose-400 rounded hover:bg-slate-800"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Mandatory Explicit Confirmation Modal for Drive Mutations/Deletions */}
      {pendingMutation && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drive-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-cyan-400/50 bg-slate-950 p-6 shadow-[0_0_32px_rgba(7,255,255,0.2)] space-y-4 text-slate-100">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3
                  id="drive-confirm-title"
                  className="text-sm font-semibold text-white"
                >
                  {pendingMutation.type === 'upload'
                    ? '¿Subir archivo a Google Drive?'
                    : pendingMutation.type === 'create_folder'
                      ? '¿Crear nueva carpeta en Google Drive?'
                      : pendingMutation.type === 'rename'
                        ? '¿Renombrar elemento en Google Drive?'
                        : '¿Mover a la papelera de Google Drive?'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Cuenta: {activeGoogleEmail || 'Google Drive'}
                </p>
              </div>
              <button
                type="button"
                disabled={executingMutation}
                onClick={() => setPendingMutation(null)}
                aria-label="Cerrar diálogo"
                className="p-1 text-slate-400 hover:text-white rounded"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-md border border-slate-800 bg-slate-900/75 p-3.5 text-xs text-slate-200 space-y-1">
              {pendingMutation.type === 'upload' && (
                <>
                  <p>
                    Archivo:{' '}
                    <span className="font-semibold text-white">
                      {pendingMutation.file.name}
                    </span>
                  </p>
                  <p className="text-slate-400 font-mono">
                    Tamaño: {formatBytes(String(pendingMutation.file.size))}
                  </p>
                </>
              )}
              {pendingMutation.type === 'create_folder' && (
                <p>
                  Se creará la carpeta{' '}
                  <span className="font-semibold text-white">
                    "{pendingMutation.name}"
                  </span>{' '}
                  en tu unidad de Google Drive.
                </p>
              )}
              {pendingMutation.type === 'rename' && (
                <p>
                  Cambiar nombre de{' '}
                  <span className="font-semibold text-white">
                    "{pendingMutation.file.name}"
                  </span>{' '}
                  a{' '}
                  <span className="font-semibold text-cyan-300">
                    "{pendingMutation.newName}"
                  </span>
                  .
                </p>
              )}
              {pendingMutation.type === 'trash' && (
                <p>
                  El elemento{' '}
                  <span className="font-semibold text-rose-300">
                    "{pendingMutation.file.name}"
                  </span>{' '}
                  se moverá a la papelera de tu Google Drive.
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={executingMutation}
                onClick={() => setPendingMutation(null)}
                className="px-4 py-2 text-xs font-medium text-slate-300 border border-slate-700 rounded-md hover:bg-slate-900 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={executingMutation}
                onClick={() => void handleConfirmMutation()}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md disabled:opacity-50 ${
                  pendingMutation.type === 'trash'
                    ? 'bg-rose-500 hover:bg-rose-400 text-white'
                    : 'bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950'
                }`}
              >
                {executingMutation ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Aplicando...
                  </>
                ) : pendingMutation.type === 'trash' ? (
                  'Mover a papelera'
                ) : (
                  'Confirmar'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
