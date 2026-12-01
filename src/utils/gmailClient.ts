import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  isSafeAttachmentDataUrl,
  MailAttachment,
  OWNER_DISPLAY_HANDLE,
  OWNER_EMAIL,
  SUPPORT_EMAIL,
} from '../shared/msndigital';

export const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.readonly',
];

export const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
];

export const WORKSPACE_SCOPES = [...GMAIL_SCOPES, ...DRIVE_SCOPES];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

let isSigningIn = false;
// Cache the OAuth access token strictly in memory (never in localStorage/sessionStorage).
let cachedAccessToken: string | null = null;

export interface GmailAttachmentMeta {
  attachmentId: string;
  filename: string;
  mimeType: string;
  size: number;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  from: string;
  to: string;
  replyTo: string;
  subject: string;
  date: string;
  snippet: string;
  bodyText: string;
  labelIds: string[];
  attachmentsMeta: GmailAttachmentMeta[];
}

export interface GmailProfileInfo {
  emailAddress: string;
  messagesTotal: number;
  threadsTotal: number;
}

export function initGmailAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void,
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function connectGoogleGmail(
  loginHint?: string,
): Promise<{ user: User; accessToken: string }> {
  const provider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters(
    loginHint
      ? { prompt: 'select_account', login_hint: loginHint }
      : { prompt: 'select_account' },
  );

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        'No se recibió el token de acceso de Gmail desde Google. Vuelve a intentarlo.',
      );
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getGmailAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearCachedGmailAccessToken(): void {
  cachedAccessToken = null;
}

export async function disconnectGoogleGmail(): Promise<void> {
  await auth.signOut();
  cachedAccessToken = null;
}

function encodeBase64UrlBytes(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeUtf8Base64Url(str: string): string {
  return encodeBase64UrlBytes(new TextEncoder().encode(str));
}

function encodeUtf8Base64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function encodeRfc2047Header(text: string): string {
  if (/^[\x20-\x7E]*$/.test(text)) {
    return `"${text.replace(/"/g, '\\"')}"`;
  }
  return `=?UTF-8?B?${encodeUtf8Base64(text)}?=`;
}

function encodeRfc2047Subject(text: string): string {
  if (/^[\x20-\x7E]*$/.test(text)) {
    return text;
  }
  return `=?UTF-8?B?${encodeUtf8Base64(text)}?=`;
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]/g, '').trim();
}

function wrapBase64(base64: string): string {
  return base64.replace(/(.{76})/g, '$1\r\n');
}

function buildBrandedOutboundBody(params: {
  body: string;
  platformEmail: string;
  platformHandle: string;
  portalUrl?: string;
}): string {
  const cleanBody = (params.body || '(Archivo adjunto)').trim();
  const portalLine = params.portalUrl
    ? `\nBuzón directo MSNcorreodigital (para enviar mensajes, archivos o imágenes a ${params.platformEmail} o hablar con la IA ${SUPPORT_EMAIL}): ${params.portalUrl}`
    : '';

  return `${cleanBody}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Enviado desde plataforma MSNcorreodigital
Identidad de plataforma: ${params.platformHandle} · ${params.platformEmail}
Para responder al buzón MSNcorreodigital escribe a: ${params.platformEmail}
Asistente IA automático (texto, archivos e imágenes): ${SUPPORT_EMAIL}${portalLine}`;
}

function buildMimeEmail(params: {
  to: string;
  subject: string;
  body: string;
  fromDisplayName: string;
  fromGoogleEmail?: string;
  platformEmail: string;
  platformHandle: string;
  replyTo?: string;
  portalUrl?: string;
  attachments?: MailAttachment[];
}): string {
  const cleanTo = sanitizeHeaderValue(params.to);
  const cleanSubject = encodeRfc2047Subject(
    (params.subject || 'Sin asunto').replace(/[\r\n]+/g, ' ').trim(),
  );
  const replyAddress = sanitizeHeaderValue(params.replyTo || params.platformEmail);
  const encodedDisplay = encodeRfc2047Header(
    sanitizeHeaderValue(params.fromDisplayName),
  );

  const headers: string[] = [];
  if (params.fromGoogleEmail) {
    headers.push(
      `From: ${encodedDisplay} <${sanitizeHeaderValue(params.fromGoogleEmail)}>`,
    );
  }
  headers.push(`To: ${cleanTo}`);
  headers.push(
    `Reply-To: ${encodeRfc2047Header(sanitizeHeaderValue(params.platformHandle))} <${replyAddress}>`,
  );
  headers.push(`X-MSNdigital-Identity: ${sanitizeHeaderValue(params.platformHandle)}`);
  headers.push(`X-MSNdigital-Origin: ${sanitizeHeaderValue(params.platformEmail)}`);
  headers.push(`Subject: ${cleanSubject}`);
  headers.push('MIME-Version: 1.0');

  const formattedBody = buildBrandedOutboundBody({
    body: params.body,
    platformEmail: params.platformEmail,
    platformHandle: params.platformHandle,
    portalUrl: params.portalUrl,
  });

  const attachments = params.attachments ?? [];
  if (attachments.length === 0) {
    headers.push('Content-Type: text/plain; charset="UTF-8"');
    headers.push('Content-Transfer-Encoding: base64');
    return `${headers.join('\r\n')}\r\n\r\n${wrapBase64(encodeUtf8Base64(formattedBody))}`;
  }

  const boundary = `msndigital_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  headers.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);

  const parts: string[] = [
    `--${boundary}\r\nContent-Type: text/plain; charset="UTF-8"\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrapBase64(encodeUtf8Base64(formattedBody))}`,
  ];

  for (const att of attachments) {
    const match = /^data:([^;]+);base64,(.+)$/i.exec(att.dataUrl);
    if (!match) continue;
    const mimeType = match[1] || att.mimeType || 'application/octet-stream';
    const base64Data = match[2];
    const safeName = att.name.replace(/["\r\n]/g, '_');
    parts.push(
      `--${boundary}\r\nContent-Type: ${mimeType}; name="${safeName}"\r\nContent-Disposition: attachment; filename="${safeName}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrapBase64(base64Data)}`,
    );
  }

  parts.push(`--${boundary}--`);
  return `${headers.join('\r\n')}\r\n\r\n${parts.join('\r\n')}`;
}

async function handleGmailApiError(res: Response, fallback: string): Promise<never> {
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error(
      'Tu sesión de Google Gmail expiró. Vuelve a hacer clic en "Sign in with Google".',
    );
  }
  const errJson = await res.json().catch(() => null);
  const apiMessage =
    typeof errJson?.error?.message === 'string' ? errJson.error.message : '';
  throw new Error(apiMessage || fallback);
}

export async function fetchGmailProfile(
  accessToken: string,
): Promise<GmailProfileInfo> {
  const res = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/profile',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!res.ok) {
    await handleGmailApiError(res, 'No se pudo obtener el perfil de Gmail.');
  }
  return res.json();
}

function decodeBase64UrlUtf8(data?: string): string {
  if (!data) return '';
  try {
    const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4;
    const padded = pad ? base64 + '='.repeat(4 - pad) : base64;
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

interface GmailPayloadPart {
  filename?: string;
  mimeType?: string;
  body?: { data?: string; attachmentId?: string; size?: number };
  parts?: GmailPayloadPart[];
  headers?: Array<{ name?: string; value?: string }>;
}

function extractTextFromPayload(payload?: GmailPayloadPart): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64UrlUtf8(payload.body.data);
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      const found = extractTextFromPayload(part);
      if (found) return found;
    }
  }
  if (payload.body?.data && !payload.filename) {
    return decodeBase64UrlUtf8(payload.body.data);
  }
  return '';
}

function extractAttachmentsMeta(
  payload?: GmailPayloadPart,
  out: GmailAttachmentMeta[] = [],
): GmailAttachmentMeta[] {
  if (!payload) return out;
  if (payload.filename && payload.body?.attachmentId) {
    out.push({
      attachmentId: payload.body.attachmentId,
      filename: payload.filename,
      mimeType: payload.mimeType || 'application/octet-stream',
      size: Number(payload.body.size ?? 0),
    });
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      extractAttachmentsMeta(part, out);
    }
  }
  return out;
}

function getHeaderValue(
  headers: Array<{ name?: string; value?: string }> | undefined,
  name: string,
): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  return headers.find((h) => h.name?.toLowerCase() === target)?.value ?? '';
}

export async function listGmailMessages(
  accessToken: string,
  maxResults = 12,
  query?: string,
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams({
    maxResults: String(maxResults),
  });
  if (query && query.trim()) {
    params.set('q', query.trim());
  }

  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!listRes.ok) {
    await handleGmailApiError(listRes, 'No se pudieron listar los mensajes de Gmail.');
  }

  const listJson = await listRes.json();
  const refs: Array<{ id: string; threadId: string }> = Array.isArray(
    listJson?.messages,
  )
    ? listJson.messages
    : [];

  if (refs.length === 0) return [];

  const details = await Promise.all(
    refs.slice(0, maxResults).map(async (ref) => {
      const detailRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=full`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      if (!detailRes.ok) return null;
      const msg = await detailRes.json();
      const headers = msg?.payload?.headers as
        | Array<{ name?: string; value?: string }>
        | undefined;
      const bodyText =
        extractTextFromPayload(msg?.payload).trim() || msg?.snippet || '';
      const attachmentsMeta = extractAttachmentsMeta(msg?.payload, []);
      return {
        id: String(msg.id ?? ref.id),
        threadId: String(msg.threadId ?? ref.threadId ?? ''),
        from: getHeaderValue(headers, 'From') || '(Desconocido)',
        to: getHeaderValue(headers, 'To') || '',
        replyTo: getHeaderValue(headers, 'Reply-To') || '',
        subject: getHeaderValue(headers, 'Subject') || '(Sin asunto)',
        date: getHeaderValue(headers, 'Date') || '',
        snippet: String(msg.snippet ?? ''),
        bodyText,
        labelIds: Array.isArray(msg.labelIds) ? msg.labelIds : [],
        attachmentsMeta,
      } satisfies GmailMessageSummary;
    }),
  );

  return details.filter((d): d is GmailMessageSummary => d !== null);
}

export async function downloadGmailAttachments(
  accessToken: string,
  messageId: string,
  metaList: GmailAttachmentMeta[],
): Promise<MailAttachment[]> {
  const MAX_FILES = 5;
  const MAX_BYTES = 5 * 1024 * 1024;
  const results: MailAttachment[] = [];

  for (const meta of metaList.slice(0, MAX_FILES)) {
    if (meta.size > MAX_BYTES) continue;
    const res = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(meta.attachmentId)}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    if (!res.ok) continue;
    const json = await res.json().catch(() => null);
    const rawData = typeof json?.data === 'string' ? json.data : '';
    if (!rawData) continue;

    const standardBase64 = rawData.replace(/-/g, '+').replace(/_/g, '/');
    const mime = (meta.mimeType || 'application/octet-stream').toLowerCase();
    const dataUrl = `data:${mime};base64,${standardBase64}`;
    if (!isSafeAttachmentDataUrl(dataUrl)) continue;

    const kind: MailAttachment['kind'] = mime.startsWith('image/')
      ? 'image'
      : mime.startsWith('video/')
        ? 'video'
        : 'file';

    results.push({
      id: crypto.randomUUID(),
      name: meta.filename,
      mimeType: mime,
      size: meta.size || Math.round((standardBase64.length * 3) / 4),
      kind,
      dataUrl,
    });
  }

  return results;
}

export async function sendViaGmailApi(params: {
  accessToken: string;
  to: string;
  subject: string;
  body: string;
  fromDisplayName?: string;
  fromGoogleEmail?: string;
  platformEmail?: string;
  platformHandle?: string;
  replyTo?: string;
  portalUrl?: string;
  attachments?: MailAttachment[];
}): Promise<{ id: string; threadId: string; labelIds?: string[] }> {
  const platformEmail = params.platformEmail || OWNER_EMAIL;
  const platformHandle =
    params.platformHandle ||
    (platformEmail.toLowerCase() === OWNER_EMAIL.toLowerCase()
      ? OWNER_DISPLAY_HANDLE
      : platformEmail);
  const fromDisplayName =
    params.fromDisplayName || `${platformHandle} (${platformEmail})`;

  const mime = buildMimeEmail({
    to: params.to,
    subject: params.subject,
    body: params.body,
    fromDisplayName,
    fromGoogleEmail: params.fromGoogleEmail,
    platformEmail,
    platformHandle,
    replyTo: params.replyTo || platformEmail,
    portalUrl: params.portalUrl,
    attachments: params.attachments,
  });
  const raw = encodeUtf8Base64Url(mime);

  const res = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    },
  );

  if (!res.ok) {
    await handleGmailApiError(
      res,
      'No se pudo enviar el correo a través de Google Gmail.',
    );
  }

  return res.json();
}
