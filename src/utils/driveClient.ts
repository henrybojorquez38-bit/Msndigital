import { isSafeAttachmentDataUrl, MailAttachment } from '../shared/msndigital';
import { clearCachedGmailAccessToken } from './gmailClient';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  parents?: string[];
  trashed?: boolean;
}

export interface DriveAboutInfo {
  user?: {
    displayName?: string;
    emailAddress?: string;
    photoLink?: string;
  };
  storageQuota?: {
    limit?: string;
    usage?: string;
    usageInDrive?: string;
    usageInDriveTrash?: string;
  };
}

export interface DriveActivityEntry {
  timestamp?: string;
  primaryAction: string;
  targetTitle: string;
}

const GOOGLE_DOC_EXPORTS: Record<
  string,
  { mimeType: string; ext: string }
> = {
  'application/vnd.google-apps.document': {
    mimeType: 'application/pdf',
    ext: '.pdf',
  },
  'application/vnd.google-apps.spreadsheet': {
    mimeType: 'application/pdf',
    ext: '.pdf',
  },
  'application/vnd.google-apps.presentation': {
    mimeType: 'application/pdf',
    ext: '.pdf',
  },
  'application/vnd.google-apps.drawing': {
    mimeType: 'image/png',
    ext: '.png',
  },
};

async function handleDriveApiError(res: Response, fallback: string): Promise<never> {
  if (res.status === 401) {
    clearCachedGmailAccessToken();
    throw new Error(
      'Tu sesión de Google Workspace expiró. Vuelve a hacer clic en "Sign in with Google".',
    );
  }
  const errJson = await res.json().catch(() => null);
  const apiMessage =
    typeof errJson?.error?.message === 'string' ? errJson.error.message : '';
  throw new Error(apiMessage || fallback);
}

export async function fetchDriveAbout(
  accessToken: string,
): Promise<DriveAboutInfo> {
  const res = await fetch(
    'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink),storageQuota(limit,usage,usageInDrive,usageInDriveTrash)',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!res.ok) {
    await handleDriveApiError(
      res,
      'No se pudo obtener la información de tu cuenta de Google Drive.',
    );
  }
  return res.json();
}

export async function listDriveFiles(
  accessToken: string,
  options?: {
    searchQuery?: string;
    filterMode?: 'all' | 'folders' | 'files';
    pageSize?: number;
  },
): Promise<DriveFileItem[]> {
  const clauses: string[] = ['trashed = false'];
  const qText = options?.searchQuery?.trim();
  if (qText) {
    const escaped = qText.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }
  if (options?.filterMode === 'folders') {
    clauses.push("mimeType = 'application/vnd.google-apps.folder'");
  } else if (options?.filterMode === 'files') {
    clauses.push("mimeType != 'application/vnd.google-apps.folder'");
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: String(options?.pageSize ?? 25),
    orderBy: 'folder,modifiedTime desc',
    fields:
      'files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink,parents,trashed)',
  });

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!res.ok) {
    await handleDriveApiError(
      res,
      'No se pudieron listar los archivos de Google Drive.',
    );
  }
  const data = await res.json();
  return Array.isArray(data?.files) ? data.files : [];
}

export async function createDriveFolder(
  accessToken: string,
  name: string,
): Promise<DriveFileItem> {
  const cleanName = name.trim();
  if (!cleanName) {
    throw new Error('Escribe un nombre para la carpeta.');
  }
  const res = await fetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: cleanName,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    },
  );
  if (!res.ok) {
    await handleDriveApiError(
      res,
      'No se pudo crear la carpeta en Google Drive.',
    );
  }
  return res.json();
}

export async function uploadFileToDrive(
  accessToken: string,
  file: File,
): Promise<DriveFileItem> {
  const metadata = {
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' }),
  );
  form.append('file', file);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    },
  );
  if (!res.ok) {
    await handleDriveApiError(
      res,
      `No se pudo subir "${file.name}" a Google Drive.`,
    );
  }
  return res.json();
}

export async function renameDriveFile(
  accessToken: string,
  fileId: string,
  newName: string,
): Promise<DriveFileItem> {
  const cleanName = newName.trim();
  if (!cleanName) {
    throw new Error('El nuevo nombre no puede estar vacío.');
  }
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,modifiedTime,webViewLink`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: cleanName }),
    },
  );
  if (!res.ok) {
    await handleDriveApiError(
      res,
      'No se pudo renombrar el elemento en Google Drive.',
    );
  }
  return res.json();
}

export async function trashDriveFile(
  accessToken: string,
  fileId: string,
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ trashed: true }),
    },
  );
  if (!res.ok) {
    await handleDriveApiError(
      res,
      'No se pudo mover el archivo a la papelera de Google Drive.',
    );
  }
}

export async function downloadDriveFileBlob(
  accessToken: string,
  file: DriveFileItem,
): Promise<{ blob: Blob; fileName: string; mimeType: string }> {
  const exportConfig = GOOGLE_DOC_EXPORTS[file.mimeType];
  const url = exportConfig
    ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}/export?mimeType=${encodeURIComponent(exportConfig.mimeType)}`
    : `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    await handleDriveApiError(
      res,
      `No se pudo descargar "${file.name}" desde Google Drive.`,
    );
  }

  const blob = await res.blob();
  const mimeType = exportConfig
    ? exportConfig.mimeType
    : blob.type || file.mimeType || 'application/octet-stream';
  const fileName =
    exportConfig && !file.name.toLowerCase().endsWith(exportConfig.ext)
      ? `${file.name}${exportConfig.ext}`
      : file.name;

  return { blob, fileName, mimeType };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () =>
      reject(new Error('No se pudo convertir el archivo de Drive para adjuntarlo.'));
    reader.readAsDataURL(blob);
  });
}

export async function driveFileToMailAttachment(
  accessToken: string,
  file: DriveFileItem,
): Promise<MailAttachment> {
  if (file.mimeType === 'application/vnd.google-apps.folder') {
    throw new Error('Las carpetas no se pueden adjuntar directamente.');
  }

  const { blob, fileName, mimeType } = await downloadDriveFileBlob(
    accessToken,
    file,
  );

  const MAX_ATTACH_BYTES = 5 * 1024 * 1024;
  if (blob.size > MAX_ATTACH_BYTES) {
    throw new Error(
      `"${fileName}" supera el límite de 5 MB permitido para adjuntos de correo.`,
    );
  }

  const rawDataUrl = await blobToDataUrl(blob);
  // Ensure clean mime prefix if browser returned generic blob type
  const dataUrl = rawDataUrl.startsWith('data:;base64,')
    ? `data:${mimeType};base64,${rawDataUrl.slice('data:;base64,'.length)}`
    : rawDataUrl;

  if (!isSafeAttachmentDataUrl(dataUrl)) {
    throw new Error(
      `El formato "${mimeType}" de "${fileName}" no está permitido como adjunto seguro.`,
    );
  }

  const lowerMime = mimeType.toLowerCase();
  const kind: MailAttachment['kind'] = lowerMime.startsWith('image/')
    ? 'image'
    : lowerMime.startsWith('video/')
      ? 'video'
      : 'file';

  return {
    id: crypto.randomUUID(),
    name: fileName,
    mimeType,
    size: blob.size,
    kind,
    dataUrl,
  };
}

export async function listDriveActivity(
  accessToken: string,
  pageSize = 8,
): Promise<DriveActivityEntry[]> {
  const res = await fetch(
    'https://driveactivity.googleapis.com/v2/activity:query',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ pageSize }),
    },
  );
  if (!res.ok) {
    return [];
  }
  const data = await res.json().catch(() => null);
  const activities = Array.isArray(data?.activities) ? data.activities : [];

  return activities.map((act: Record<string, unknown>) => {
    const detail = (act.primaryActionDetail ?? {}) as Record<string, unknown>;
    let primaryAction = 'Actividad';
    if ('create' in detail) primaryAction = 'Creado';
    else if ('edit' in detail) primaryAction = 'Editado';
    else if ('move' in detail) primaryAction = 'Movido';
    else if ('rename' in detail) primaryAction = 'Renombrado';
    else if ('delete' in detail) primaryAction = 'Eliminado';
    else if ('restore' in detail) primaryAction = 'Restaurado';
    else if ('permissionChange' in detail) primaryAction = 'Permisos actualizados';

    const targets = Array.isArray(act.targets) ? act.targets : [];
    const firstTarget = (targets[0] ?? {}) as {
      driveItem?: { title?: string };
    };
    const targetTitle = firstTarget.driveItem?.title || 'Elemento de Drive';

    return {
      timestamp: typeof act.timestamp === 'string' ? act.timestamp : undefined,
      primaryAction,
      targetTitle,
    };
  });
}
