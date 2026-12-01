import { ChangeEvent, FormEvent, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Film,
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
  GMAIL_DOMAIN,
  isGmailAddress,
  isSafeAttachmentDataUrl,
  MailAttachment,
  OWNER_DISPLAY_HANDLE,
  OWNER_EMAIL,
  SUPPORT_ALIAS_EMAIL,
  SUPPORT_EMAIL,
} from '../shared/msndigital';

interface ExternalGmailGatewayProps {
  authToken: string;
  defaultFromGmail?: string;
  backLabel?: string;
  onBack: () => void;
}

interface AiReplyResult {
  fromEmail: string;
  fromName: string;
  toEmail: string;
  subject: string;
  body: string;
  createdAt: string;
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

export function ExternalGmailGateway({
  authToken,
  defaultFromGmail = '',
  backLabel = 'Volver',
  onBack,
}: ExternalGmailGatewayProps) {
  const [fromGmail, setFromGmail] = useState(defaultFromGmail);
  const [fromName, setFromName] = useState('');
  const [toEmail, setToEmail] = useState<string>(OWNER_EMAIL);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [attachments, setAttachments] = useState<MailAttachment[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deliveryResult, setDeliveryResult] = useState<{
    deliveredTo: string;
    deliveredHandle?: string;
    aiReply?: AiReplyResult;
  } | null>(null);

  const normalizedTo = toEmail.trim().toLowerCase();
  const isAiTarget =
    normalizedTo === SUPPORT_EMAIL.toLowerCase() ||
    normalizedTo === SUPPORT_ALIAS_EMAIL.toLowerCase() ||
    normalizedTo === AI_INFO_EMAIL.toLowerCase() ||
    normalizedTo === 'informacioniamsn@msndigital.com';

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

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setDeliveryResult(null);

    const cleanFrom = fromGmail.trim().toLowerCase();
    if (!isGmailAddress(cleanFrom)) {
      setError(`Ingresa tu correo válido terminado en ${GMAIL_DOMAIN}.`);
      return;
    }

    if (!body.trim() && attachments.length === 0) {
      setError('Escribe tu mensaje o adjunta al menos un archivo o imagen.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/msndigital/external-gmail/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          fromGmail: cleanFrom,
          fromName: fromName.trim(),
          toEmail: toEmail.trim(),
          subject: subject.trim(),
          body: body.trim(),
          attachments,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          data?.error ?? 'No se pudo entregar el mensaje desde @gmail.com.',
        );
      }

      setDeliveryResult({
        deliveredTo: data.deliveredTo,
        deliveredHandle: data.deliveredHandle,
        aiReply: data.aiReply,
      });
      setBody('');
      setAttachments([]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Error al enviar el mensaje.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-white flex items-center gap-2">
            <Mail className="h-5 w-5 text-cyan-400" aria-hidden="true" />
            Buzón directo para correos @gmail.com
          </h2>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
            Envía mensajes, archivos o imágenes desde tu cuenta{' '}
            <span className="font-mono text-cyan-300">@gmail.com</span> directamente al buzón{' '}
            <span className="font-mono text-emerald-300">{OWNER_EMAIL}</span> (
            <span className="font-mono text-cyan-300">{OWNER_DISPLAY_HANDLE}</span>) o conversa en automático con la IA en{' '}
            <span className="font-mono text-cyan-300">{SUPPORT_EMAIL}</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300 hover:text-cyan-200 transition-colors shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {backLabel}
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="ext-gmail-from"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Tu correo (@gmail.com)
            </label>
            <input
              id="ext-gmail-from"
              type="email"
              value={fromGmail}
              onChange={(e) => {
                setFromGmail(e.target.value);
                setError(null);
              }}
              placeholder="example@gmail.com"
              className="w-full rounded-md border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
            />
          </div>

          <div>
            <label
              htmlFor="ext-gmail-name"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Tu nombre (opcional)
            </label>
            <input
              id="ext-gmail-name"
              type="text"
              maxLength={80}
              value={fromName}
              onChange={(e) => setFromName(e.target.value)}
              placeholder="Ej. Carlos Méndez"
              className="w-full rounded-md border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="ext-gmail-to"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Destinatario en MSNcorreodigital
              </label>
              <input
                id="ext-gmail-to"
                type="email"
                value={toEmail}
                onChange={(e) => {
                  setToEmail(e.target.value);
                  setError(null);
                }}
                placeholder={OWNER_EMAIL}
                className="w-full rounded-md border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm font-mono text-cyan-300 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              />
            </div>

            <div>
              <label
                htmlFor="ext-gmail-subject"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Asunto (opcional)
              </label>
              <input
                id="ext-gmail-subject"
                type="text"
                maxLength={160}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Consulta o archivo adjunto..."
                className="w-full rounded-md border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs pt-0.5">
            <span className="text-slate-400">Elegir destino:</span>
            <button
              type="button"
              onClick={() => setToEmail(OWNER_EMAIL)}
              className={`px-2.5 py-1 rounded border font-mono transition-colors ${
                normalizedTo === OWNER_EMAIL
                  ? 'border-emerald-400/70 bg-emerald-950/50 text-emerald-200'
                  : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-cyan-400/60'
              }`}
            >
              {OWNER_EMAIL} ({OWNER_DISPLAY_HANDLE})
            </button>
            <button
              type="button"
              onClick={() => setToEmail(SUPPORT_EMAIL)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border font-mono transition-colors ${
                normalizedTo === SUPPORT_EMAIL
                  ? 'border-cyan-400/70 bg-cyan-950/50 text-cyan-200'
                  : 'border-slate-700 bg-slate-900/80 text-cyan-300 hover:border-cyan-400/60'
              }`}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {SUPPORT_EMAIL} (IA)
            </button>
            <button
              type="button"
              onClick={() => setToEmail(SUPPORT_ALIAS_EMAIL)}
              className={`px-2.5 py-1 rounded border font-mono transition-colors ${
                normalizedTo === SUPPORT_ALIAS_EMAIL
                  ? 'border-cyan-400/70 bg-cyan-950/50 text-cyan-200'
                  : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-cyan-400/60'
              }`}
            >
              {SUPPORT_ALIAS_EMAIL}
            </button>
            <button
              type="button"
              onClick={() => setToEmail(AI_INFO_EMAIL)}
              className={`px-2.5 py-1 rounded border font-mono transition-colors ${
                normalizedTo === AI_INFO_EMAIL.toLowerCase()
                  ? 'border-emerald-400/70 bg-emerald-950/50 text-emerald-200'
                  : 'border-slate-700 bg-slate-900/80 text-emerald-300 hover:border-emerald-400/60'
              }`}
            >
              {AI_INFO_EMAIL}
            </button>
          </div>
        </div>

        {isAiTarget && (
          <div className="rounded-md border border-cyan-500/35 bg-cyan-950/35 px-3.5 py-2.5 text-xs text-cyan-200 flex items-start gap-2">
            <Sparkles className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              La IA de <span className="font-mono font-semibold">{toEmail}</span> analizará tu mensaje junto con cualquier archivo o imagen adjunta y te responderá automáticamente aquí mismo.
            </span>
          </div>
        )}

        <div>
          <label
            htmlFor="ext-gmail-body"
            className="block text-xs font-medium text-slate-300 mb-1.5"
          >
            Mensaje
          </label>
          <textarea
            id="ext-gmail-body"
            rows={4}
            maxLength={4000}
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              setError(null);
            }}
            placeholder={
              isAiTarget
                ? `Escribe tu pregunta o adjunta una imagen/archivo para ${toEmail}...`
                : `Escribe el mensaje que llegará al buzón de ${OWNER_EMAIL} (${OWNER_DISPLAY_HANDLE})...`
            }
            className="w-full rounded-md border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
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
              Adjuntar imagen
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
          </div>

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

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 disabled:opacity-50 rounded-md transition-all"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {isAiTarget ? 'Consultando IA automática...' : 'Enviando al buzón...'}
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              {isAiTarget
                ? `Enviar y recibir respuesta automática de ${toEmail}`
                : `Enviar mensaje a ${OWNER_EMAIL}`}
            </>
          )}
        </button>
      </form>

      {deliveryResult && (
        <div
          role="status"
          className="rounded-lg border border-emerald-500/45 bg-emerald-950/35 p-4 space-y-3"
        >
          <div className="flex items-start gap-2 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-emerald-100">
                Mensaje entregado a{' '}
                <span className="font-mono">{deliveryResult.deliveredTo}</span>
                {deliveryResult.deliveredHandle
                  ? ` (${deliveryResult.deliveredHandle})`
                  : ''}
              </p>
              {!deliveryResult.aiReply && (
                <p className="text-slate-300 mt-0.5">
                  El propietario podrá abrir tu mensaje, archivos e imágenes directamente en su bandeja MSNcorreodigital.
                </p>
              )}
            </div>
          </div>

          {deliveryResult.aiReply && (
            <div className="rounded-md border border-cyan-500/40 bg-slate-950/90 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                <div className="text-xs">
                  <p className="font-semibold text-cyan-300 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    {deliveryResult.aiReply.fromName}
                  </p>
                  <p className="font-mono text-slate-400">
                    De: {deliveryResult.aiReply.fromEmail} → Para:{' '}
                    {deliveryResult.aiReply.toEmail}
                  </p>
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  Respuesta automática
                </span>
              </div>
              <p className="text-xs font-semibold text-white">
                Asunto: {deliveryResult.aiReply.subject}
              </p>
              <div className="text-xs sm:text-sm text-slate-200 whitespace-pre-line leading-relaxed max-h-72 overflow-y-auto">
                {deliveryResult.aiReply.body}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
