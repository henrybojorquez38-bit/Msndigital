import { Loader2, Mail, Send, ShieldCheck, X } from 'lucide-react';
import { SUPPORT_ALIAS_EMAIL } from '../shared/msndigital';

export interface PendingGmailSendDetails {
  platformFromEmail: string;
  displayedSenderHeader?: string;
  replyToEmail?: string;
  googleSenderEmail: string;
  toEmail: string;
  subject: string;
  body: string;
  attachmentsCount: number;
  usedSupportAi?: boolean;
}

interface GmailSendConfirmModalProps {
  pending: PendingGmailSendDetails | null;
  sending: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function GmailSendConfirmModal({
  pending,
  sending,
  onCancel,
  onConfirm,
}: GmailSendConfirmModalProps) {
  if (!pending) return null;

  const displayedHeader =
    pending.displayedSenderHeader || pending.platformFromEmail;
  const replyToAddress = pending.replyToEmail || pending.platformFromEmail;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gmail-confirm-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-cyan-400/50 bg-slate-950 p-6 shadow-[0_0_32px_rgba(7,255,255,0.2)] space-y-4 text-slate-100">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg border border-cyan-500/40 bg-cyan-950/60 flex items-center justify-center shrink-0">
              <Mail className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            </div>
            <div>
              <h3
                id="gmail-confirm-title"
                className="text-sm font-semibold text-white"
              >
                Confirmar envío externo por Google Gmail
              </h3>
              <p className="text-xs text-slate-400">
                El destinatario verá tu identidad de plataforma y podrá responder directo a tu buzón.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={onCancel}
            aria-label="Cerrar confirmación"
            className="p-1 text-slate-400 hover:text-white rounded disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-4 space-y-2.5 text-xs">
          <div className="flex items-start justify-between gap-3">
            <span className="text-slate-400 shrink-0">Remitente visible:</span>
            <span className="font-mono font-semibold text-cyan-300 text-right break-all">
              {displayedHeader}
            </span>
          </div>
          <div className="flex items-start justify-between gap-3">
            <span className="text-slate-400 shrink-0">Responder a (Reply-To):</span>
            <span className="font-mono text-emerald-300 text-right break-all">
              {replyToAddress}
            </span>
          </div>
          <div className="flex items-start justify-between gap-3">
            <span className="text-slate-400 shrink-0">Transporte Google:</span>
            <span className="font-mono text-slate-300 text-right break-all">
              {pending.googleSenderEmail}
            </span>
          </div>
          {pending.usedSupportAi && (
            <div className="flex items-start justify-between gap-3">
              <span className="text-slate-400 shrink-0">Asistencia soporte IA:</span>
              <span className="font-mono text-emerald-300 text-right break-all">
                {SUPPORT_ALIAS_EMAIL}
              </span>
            </div>
          )}
          <div className="flex items-start justify-between gap-3 pt-1 border-t border-slate-800">
            <span className="text-slate-400 shrink-0">Destinatario (@gmail.com):</span>
            <span className="font-mono font-semibold text-white text-right break-all">
              {pending.toEmail}
            </span>
          </div>
          <div className="flex items-start justify-between gap-3">
            <span className="text-slate-400 shrink-0">Asunto:</span>
            <span className="text-slate-100 text-right break-words">
              {pending.subject || 'Sin asunto'}
            </span>
          </div>
          {pending.attachmentsCount > 0 && (
            <div className="flex items-start justify-between gap-3">
              <span className="text-slate-400 shrink-0">Adjuntos:</span>
              <span className="font-mono text-cyan-200">
                {pending.attachmentsCount} archivo(s)
              </span>
            </div>
          )}
        </div>

        <div className="rounded-md border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-300 max-h-32 overflow-y-auto whitespace-pre-line">
          {pending.body || '(Archivo adjunto)'}
        </div>

        <div className="flex items-start gap-2 text-[11px] text-slate-400 leading-relaxed">
          <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Gmail mostrará <span className="font-mono text-cyan-300">{displayedHeader}</span> en el remitente y enviará las respuestas a <span className="font-mono text-emerald-300">{replyToAddress}</span>, usando {pending.googleSenderEmail} como vía de entrega oficial de Google.
          </span>
        </div>

        <div className="flex justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={sending}
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-slate-300 border border-slate-700 rounded-md hover:bg-slate-900 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={() => void onConfirm()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 disabled:opacity-50 rounded-md"
          >
            {sending ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Enviando por Gmail...
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Confirmar envío por Gmail
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
