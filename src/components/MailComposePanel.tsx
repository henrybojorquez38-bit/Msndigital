import { ChangeEvent, FormEvent, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Film,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  Mail,
  Paperclip,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AI_INFO_EMAIL,
  DEFAULT_EXTERNAL_GMAIL,
  EMAIL_DOMAIN,
  GMAIL_DOMAIN,
  isGmailAddress,
  isSafeAttachmentDataUrl,
  isSupportSystemAddress,
  MailAttachment,
  OWNER_DISPLAY_HANDLE,
  OWNER_EMAIL,
  resolveSystemAiAddress,
  SUPPORT_ALIAS_EMAIL,
  SUPPORT_EMAIL,
} from '../shared/msndigital';
import {
  DriveFileItem,
  driveFileToMailAttachment,
  listDriveFiles,
} from '../utils/driveClient';
import { GoogleSignInButton } from './GoogleSignInButton';

export interface MailComposeSubmitPayload {
  fromEmail: string;
  toEmail: string;
  subject: string;
  body: string;
  curp?: string;
  attachments: MailAttachment[];
  usedSupportAi?: boolean;
}

interface MailComposePanelProps {
  authToken?: string;
  defaultFromEmail: string;
  allowEditFrom?: boolean;
  defaultToEmail?: string;
  lockToEmail?: boolean;
  defaultSubject?: string;
  defaultBody?: string;
  initialAttachments?: MailAttachment[];
  showCurpHelper?: boolean;
  submitLabel?: string;
  gmailConnected?: boolean;
  googleAccessToken?: string | null;
  gmailUserEmail?: string | null;
  gmailLoggingIn?: boolean;
  gmailAuthError?: string | null;
  onConnectGmail?: (loginHint?: string) => Promise<void>;
  onOpenExternalGmailGateway?: () => void;
  onCancel?: () => void;
  onSubmit: (payload: MailComposeSubmitPayload) => Promise<void>;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 5;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error(`No se pudo leer ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MailComposePanel({
  authToken,
  defaultFromEmail,
  allowEditFrom = false,
  defaultToEmail = '',
  lockToEmail = false,
  defaultSubject = '',
  defaultBody = '',
  initialAttachments = [],
  showCurpHelper = false,
  submitLabel = 'Enviar correo',
  gmailConnected = false,
  googleAccessToken = null,
  gmailUserEmail = null,
  gmailLoggingIn = false,
  gmailAuthError = null,
  onConnectGmail,
  onOpenExternalGmailGateway,
  onCancel,
  onSubmit,
}: MailComposePanelProps) {
  const [fromEmail, setFromEmail] = useState(defaultFromEmail);
  const [toEmail, setToEmail] = useState(defaultToEmail);
  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState(defaultBody);
  const [curp, setCurp] = useState('');
  const [attachments, setAttachments] = useState<MailAttachment[]>(initialAttachments);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [generatingAiDraft, setGeneratingAiDraft] = useState(false);
  const [usedSupportAi, setUsedSupportAi] = useState(false);
  const [drivePickerOpen, setDrivePickerOpen] = useState(false);
  const [drivePickerLoading, setDrivePickerLoading] = useState(false);
  const [drivePickerFiles, setDrivePickerFiles] = useState<DriveFileItem[]>([]);
  const [attachingDriveId, setAttachingDriveId] = useState<string | null>(null);

  const trimmedTo = toEmail.trim().toLowerCase();
  const isSupportTarget = isSupportSystemAddress(toEmail);
  const isAiInfoTarget = resolveSystemAiAddress(toEmail) === AI_INFO_EMAIL;
  const isGmailTarget = trimmedTo.endsWith(GMAIL_DOMAIN);
  const isValidGmailTarget = isGmailAddress(trimmedTo);
  const isOwnerAccount =
    defaultFromEmail.toLowerCase() === OWNER_EMAIL.toLowerCase();

  const handleGenerateSupportAiDraft = async () => {
    if (!authToken) return;
    setError(null);

    if (!isValidGmailTarget) {
      setError(`Escribe primero un correo válido terminado en ${GMAIL_DOMAIN}.`);
      return;
    }

    setGeneratingAiDraft(true);
    try {
      const res = await fetch('/api/msndigital/mail/support-gmail-draft', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          toEmail: trimmedTo,
          subject: subject.trim(),
          prompt: body.trim(),
          googleSenderEmail: gmailUserEmail || DEFAULT_EXTERNAL_GMAIL,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.body) {
        throw new Error(
          data?.error ??
            `No se pudo generar el borrador con ${SUPPORT_ALIAS_EMAIL}.`,
        );
      }
      if (typeof data.subject === 'string' && data.subject.trim()) {
        setSubject(data.subject.trim());
      }
      setBody(String(data.body));
      setUsedSupportAi(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error al generar respuesta con soporte IA.',
      );
    } finally {
      setGeneratingAiDraft(false);
    }
  };

  const handleToggleDrivePicker = async () => {
    setError(null);
    const nextOpen = !drivePickerOpen;
    setDrivePickerOpen(nextOpen);
    if (!nextOpen || !googleAccessToken) return;

    setDrivePickerLoading(true);
    try {
      const files = await listDriveFiles(googleAccessToken, {
        filterMode: 'files',
        pageSize: 12,
      });
      setDrivePickerFiles(files);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar archivos desde Google Drive.',
      );
    } finally {
      setDrivePickerLoading(false);
    }
  };

  const handleSelectDriveFile = async (file: DriveFileItem) => {
    if (!googleAccessToken) return;
    setError(null);
    if (attachments.length >= MAX_FILES) {
      setError(`Puedes adjuntar hasta ${MAX_FILES} archivos por mensaje.`);
      return;
    }

    setAttachingDriveId(file.id);
    try {
      const attachment = await driveFileToMailAttachment(googleAccessToken, file);
      setAttachments((prev) => [...prev, attachment]);
      setDrivePickerOpen(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `No se pudo adjuntar "${file.name}" desde Google Drive.`,
      );
    } finally {
      setAttachingDriveId(null);
    }
  };

  const handleAttachFiles = async (
    e: ChangeEvent<HTMLInputElement>,
    forcedKind?: 'image' | 'video' | 'file',
  ) => {
    setError(null);
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    if (attachments.length + files.length > MAX_FILES) {
      setError(`Puedes adjuntar hasta ${MAX_FILES} archivos por mensaje.`);
      return;
    }

    const nextItems: MailAttachment[] = [];
    for (const file of files) {
      if (file.size > MAX_FILE_BYTES) {
        setError(`"${file.name}" supera el límite de 5 MB por archivo.`);
        return;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        if (!isSafeAttachmentDataUrl(dataUrl)) {
          setError(
            `El tipo de archivo "${file.name}" no está permitido. Usa fotos, videos, PDF o texto.`,
          );
          return;
        }
        const mime = file.type.toLowerCase() || 'application/octet-stream';
        const kind: MailAttachment['kind'] =
          forcedKind ??
          (mime.startsWith('image/')
            ? 'image'
            : mime.startsWith('video/')
              ? 'video'
              : 'file');

        nextItems.push({
          id: crypto.randomUUID(),
          name: file.name,
          mimeType: mime,
          size: file.size,
          kind,
          dataUrl,
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : `Error al adjuntar ${file.name}.`,
        );
        return;
      }
    }

    setAttachments((prev) => [...prev, ...nextItems]);
  };

  const handleFormSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (isGmailTarget && !isValidGmailTarget) {
      setError(`Ingresa un correo válido terminado en ${GMAIL_DOMAIN}.`);
      return;
    }

    if (isGmailTarget && !gmailConnected) {
      setError(
        `Conecta tu cuenta de Google con el botón "Sign in with Google" antes de enviar a ${GMAIL_DOMAIN}.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        fromEmail: fromEmail.trim(),
        toEmail: toEmail.trim(),
        subject: subject.trim(),
        body: body.trim(),
        curp: curp.trim().toUpperCase(),
        attachments,
        usedSupportAi,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo enviar el correo.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      className="bg-slate-950/82 backdrop-blur-md border border-slate-800/90 rounded-lg p-6 space-y-4 text-slate-100"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-base font-semibold text-white">
            Enviar correo MSNcorreodigital
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Envía mensajes o archivos a cuentas {EMAIL_DOMAIN}, cuentas IA o correos externos{' '}
            <span className="font-mono text-cyan-300">{GMAIL_DOMAIN}</span>.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {onOpenExternalGmailGateway && (
            <button
              type="button"
              onClick={onOpenExternalGmailGateway}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 rounded-md whitespace-nowrap transition-all"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              Enviar desde @gmail.com
            </button>
          )}
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs font-medium text-slate-400 hover:text-white transition-colors"
            >
              Volver
            </button>
          )}
        </div>
      </div>

      {/* Línea De: */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 border-b border-slate-800/80 pb-3">
        <label
          htmlFor="compose-from"
          className="text-xs font-semibold text-slate-300 w-16 shrink-0"
        >
          De:
        </label>
        {allowEditFrom ? (
          <input
            id="compose-from"
            type="text"
            value={fromEmail}
            onChange={(e) => setFromEmail(e.target.value)}
            placeholder={`tucorreo${EMAIL_DOMAIN}`}
            className="flex-1 rounded-md border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm font-mono text-cyan-300 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
          />
        ) : (
          <div className="flex-1 flex flex-wrap items-center gap-2">
            <input
              id="compose-from"
              type="text"
              readOnly
              value={
                isOwnerAccount
                  ? `${OWNER_DISPLAY_HANDLE} (${fromEmail})`
                  : fromEmail
              }
              className="flex-1 min-w-[200px] rounded-md border border-slate-800 bg-slate-900/60 px-3 py-2 text-sm font-mono text-cyan-300 focus:outline-none"
            />
            {isGmailTarget && gmailConnected && gmailUserEmail && (
              <span className="text-xs font-mono text-emerald-300 border border-emerald-500/35 bg-emerald-950/40 px-2.5 py-1.5 rounded-md">
                Transporte Gmail: {gmailUserEmail}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Línea Para: (usuario o correo) + línea de Asunto situada junto al destinatario */}
      <div className="space-y-3 border-b border-slate-800/80 pb-3.5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6">
            <label
              htmlFor="compose-to"
              className="block text-xs font-semibold text-slate-300 mb-1"
            >
              Para ({EMAIL_DOMAIN} o {GMAIL_DOMAIN}):
            </label>
            <input
              id="compose-to"
              type="text"
              readOnly={lockToEmail}
              value={toEmail}
              onChange={(e) => {
                setToEmail(e.target.value);
                setError(null);
              }}
              placeholder={`usuario${EMAIL_DOMAIN} o correo${GMAIL_DOMAIN}`}
              className={`w-full rounded-md border px-3 py-2 text-sm font-mono focus:outline-none ${
                lockToEmail
                  ? 'border-slate-800 bg-slate-900/60 text-cyan-300'
                  : 'border-slate-700 bg-slate-900/90 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20'
              }`}
            />
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="compose-subject"
              className="block text-xs font-semibold text-slate-300 mb-1"
            >
              Asunto del mensaje (opcional):
            </label>
            <input
              id="compose-subject"
              type="text"
              maxLength={160}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Escribe el asunto si deseas agregarlo..."
              className="w-full rounded-md border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
            />
          </div>
        </div>

        {!lockToEmail && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs">
            <span className="text-slate-400">Destinos rápidos:</span>
            <button
              type="button"
              onClick={() => {
                setToEmail(DEFAULT_EXTERNAL_GMAIL);
                if (!subject) setSubject('Comunicado desde MSNcorreodigital');
              }}
              className="text-amber-300 hover:text-amber-200 underline underline-offset-2 font-mono inline-flex items-center gap-1"
            >
              <Mail className="h-3 w-3" aria-hidden="true" />
              {DEFAULT_EXTERNAL_GMAIL}
            </button>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => {
                setToEmail(SUPPORT_ALIAS_EMAIL);
                if (!subject) setSubject('Consulta para Soporte Digital IA');
              }}
              className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2 font-mono inline-flex items-center gap-1"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {SUPPORT_ALIAS_EMAIL}
            </button>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => {
                setToEmail(SUPPORT_EMAIL);
                if (!subject) setSubject('Olvidé mi contraseña — Validación de CURP');
              }}
              className="text-cyan-400 hover:text-cyan-300 underline underline-offset-2 font-mono"
            >
              {SUPPORT_EMAIL}
            </button>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => {
                setToEmail(AI_INFO_EMAIL);
                if (!subject) setSubject('Consulta para Información IA MSN');
              }}
              className="text-emerald-400 hover:text-emerald-300 underline underline-offset-2 font-mono inline-flex items-center gap-1"
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {AI_INFO_EMAIL}
            </button>
          </div>
        )}
      </div>

      {/* External Google Gmail Bridge Banner */}
      {isGmailTarget && (
        <div className="rounded-lg border border-cyan-500/35 bg-slate-900/80 p-4 space-y-3">
          {!gmailConnected ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-white">
                  Envío externo hacia Google Gmail ({trimmedTo})
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Conecta tu cuenta de Google (como{' '}
                  <span className="font-mono text-cyan-300">
                    {DEFAULT_EXTERNAL_GMAIL}
                  </span>
                  ) para autorizar el envío real a buzones{' '}
                  <span className="font-mono">{GMAIL_DOMAIN}</span>.
                </p>
                {gmailAuthError && (
                  <p role="alert" className="text-xs text-rose-400">
                    {gmailAuthError}
                  </p>
                )}
              </div>
              {onConnectGmail && (
                <div className="shrink-0">
                  <GoogleSignInButton
                    onClick={() => void onConnectGmail(DEFAULT_EXTERNAL_GMAIL)}
                    disabled={gmailLoggingIn}
                    label={gmailLoggingIn ? 'Conectando...' : 'Sign in with Google'}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  Gmail externo listo ({gmailUserEmail})
                </p>
                <p className="text-[11px] text-slate-400">
                  Se enviará directamente a {trimmedTo} con confirmación previa.
                </p>
              </div>
              {authToken && (
                <button
                  type="button"
                  disabled={generatingAiDraft}
                  onClick={() => void handleGenerateSupportAiDraft()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-cyan-200 border border-cyan-500/40 bg-slate-950/80 hover:bg-slate-800 rounded-md disabled:opacity-50 transition-colors"
                >
                  {generatingAiDraft ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Redactando con IA...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      Redactar con {SUPPORT_ALIAS_EMAIL}
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* CURP input helper when emailing support */}
      {(showCurpHelper || isSupportTarget) && (
        <div>
          <label
            htmlFor="compose-curp"
            className="block text-xs font-medium text-cyan-300 mb-1"
          >
            Tu CURP de 18 caracteres (opcional, solo si solicitas recuperación de contraseña)
          </label>
          <input
            id="compose-curp"
            type="text"
            maxLength={18}
            value={curp}
            onChange={(e) =>
              setCurp(e.target.value.toUpperCase().replace(/\s+/g, ''))
            }
            placeholder="LOGM950412MDFRRL09"
            className="w-full rounded-md border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm font-mono uppercase tracking-wider text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
          />
        </div>
      )}

      {isAiInfoTarget && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-200">
          La inteligencia artificial de <span className="font-mono">{AI_INFO_EMAIL}</span> responderá tu mensaje directamente en tu bandeja de entrada.
        </div>
      )}

      {/* Cuerpo del mensaje */}
      <div>
        <label
          htmlFor="compose-body"
          className="block text-xs font-medium text-slate-300 mb-1"
        >
          Mensaje
        </label>
        <textarea
          id="compose-body"
          rows={6}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={
            isGmailTarget
              ? `Escribe tu mensaje para ${trimmedTo} o indica una idea y usa "Redactar con ${SUPPORT_ALIAS_EMAIL}"...`
              : isSupportTarget
                ? `Escribe tu consulta para ${SUPPORT_ALIAS_EMAIL} o "Olvidé mi contraseña" junto a tu CURP...`
                : isAiInfoTarget
                  ? 'Pregunta cualquier información o conversa libremente con la IA...'
                  : 'Escribe tu mensaje aquí...'
          }
          className="w-full rounded-md border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
        />
      </div>

      {/* Adjuntos: archivos, fotos y videos */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 border border-slate-700 bg-slate-900/90 hover:bg-slate-800 rounded-md cursor-pointer transition-colors">
            <Paperclip className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            Adjuntar archivo
            <input
              type="file"
              multiple
              accept=".pdf,.txt,.json,.doc,.docx,.xls,.xlsx,.zip,application/pdf,text/plain"
              onChange={(e) => void handleAttachFiles(e, 'file')}
              className="sr-only"
            />
          </label>

          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 border border-slate-700 bg-slate-900/90 hover:bg-slate-800 rounded-md cursor-pointer transition-colors">
            <ImageIcon className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            Adjuntar foto
            <input
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => void handleAttachFiles(e, 'image')}
              className="sr-only"
            />
          </label>

          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 border border-slate-700 bg-slate-900/90 hover:bg-slate-800 rounded-md cursor-pointer transition-colors">
            <Film className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            Adjuntar video
            <input
              type="file"
              multiple
              accept="video/*"
              onChange={(e) => void handleAttachFiles(e, 'video')}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={() => void handleToggleDrivePicker()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-cyan-200 border border-cyan-500/40 bg-slate-900/90 hover:bg-slate-800 rounded-md transition-colors"
          >
            <HardDrive className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            Adjuntar desde Google Drive
          </button>
        </div>

        {drivePickerOpen && (
          <div className="rounded-lg border border-cyan-500/35 bg-slate-900/85 p-3.5 space-y-2.5">
            {!gmailConnected || !googleAccessToken ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-300">
                  Conecta tu cuenta de Google para seleccionar archivos de Google Drive.
                </p>
                {onConnectGmail && (
                  <GoogleSignInButton
                    onClick={() => void onConnectGmail(DEFAULT_EXTERNAL_GMAIL)}
                    disabled={gmailLoggingIn}
                    label={gmailLoggingIn ? 'Conectando...' : 'Sign in with Google'}
                  />
                )}
              </div>
            ) : drivePickerLoading ? (
              <div className="py-3 flex items-center gap-2 text-xs text-slate-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" aria-hidden="true" />
                Cargando archivos de Google Drive...
              </div>
            ) : drivePickerFiles.length === 0 ? (
              <p className="text-xs text-slate-400">
                No se encontraron archivos disponibles en tu unidad de Google Drive.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                <p className="text-[11px] font-medium text-cyan-300">
                  Selecciona un archivo de Google Drive (máx. 5 MB):
                </p>
                {drivePickerFiles.map((file) => (
                  <button
                    key={file.id}
                    type="button"
                    disabled={attachingDriveId === file.id}
                    onClick={() => void handleSelectDriveFile(file)}
                    className="w-full flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-slate-950/75 hover:border-cyan-400/60 px-3 py-2 text-xs text-left transition-colors disabled:opacity-50"
                  >
                    <span className="truncate text-slate-100 font-medium">
                      {file.name}
                    </span>
                    <span className="text-cyan-300 shrink-0 font-mono text-[11px]">
                      {attachingDriveId === file.id ? 'Adjuntando...' : 'Adjuntar'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {attachments.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-slate-900/80 p-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {att.kind === 'image' ? (
                    <img
                      src={att.dataUrl}
                      alt={att.name}
                      className="h-9 w-9 rounded object-cover shrink-0 border border-slate-700"
                    />
                  ) : att.kind === 'video' ? (
                    <Film className="h-5 w-5 text-cyan-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <FileText className="h-5 w-5 text-emerald-400 shrink-0" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <p className="font-medium text-slate-100 truncate">{att.name}</p>
                    <p className="text-slate-400 font-mono tabular-nums">
                      {formatFileSize(att.size)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                  }
                  aria-label={`Quitar ${att.name}`}
                  className="p-1.5 text-slate-400 hover:text-rose-400 rounded"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-rose-500/40 bg-rose-950/60 p-3 text-xs text-rose-200 flex items-start gap-2"
        >
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex justify-end gap-3 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-slate-300 border border-slate-700 rounded-md hover:bg-slate-900"
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || (isGmailTarget && !gmailConnected)}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 disabled:opacity-50 rounded-md transition-all"
        >
          {submitting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Enviando...
            </>
          ) : (
            <>
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {isGmailTarget ? 'Revisar y enviar por Gmail' : submitLabel}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
