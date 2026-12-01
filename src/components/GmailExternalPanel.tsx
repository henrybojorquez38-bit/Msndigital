import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  LogOut,
  Mail,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  DEFAULT_EXTERNAL_GMAIL,
  MailAttachment,
  MailMessage,
  OWNER_DISPLAY_HANDLE,
  OWNER_EMAIL,
  SUPPORT_ALIAS_EMAIL,
  SUPPORT_EMAIL,
} from '../shared/msndigital';
import {
  downloadGmailAttachments,
  fetchGmailProfile,
  GmailMessageSummary,
  GmailProfileInfo,
  listGmailMessages,
} from '../utils/gmailClient';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GmailExternalPanelProps {
  authToken: string;
  accountEmail: string;
  gmailConnected: boolean;
  gmailAccessToken: string | null;
  gmailUserEmail: string | null;
  gmailLoggingIn: boolean;
  gmailAuthError: string | null;
  onConnectGmail: (loginHint?: string) => Promise<void>;
  onDisconnectGmail: () => Promise<void>;
  onComposeToGmail: (toEmail: string, subject?: string) => void;
  onMessagesImported?: (imported: MailMessage[]) => void;
  onSessionExpired: () => void;
}

function parseEmailAndName(rawFrom: string): { email: string; name: string } {
  const angleMatch = /^"?([^"<]+?)"?\s*<([^>\s]+@[^>\s]+)>$/.exec(rawFrom.trim());
  if (angleMatch) {
    return {
      name: angleMatch[1].trim() || angleMatch[2].trim(),
      email: angleMatch[2].trim().toLowerCase(),
    };
  }
  const plainMatch = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/.exec(rawFrom);
  const email = plainMatch ? plainMatch[1].toLowerCase() : rawFrom.trim().toLowerCase();
  return {
    name: email,
    email,
  };
}

export function GmailExternalPanel({
  authToken,
  accountEmail,
  gmailConnected,
  gmailAccessToken,
  gmailUserEmail,
  gmailLoggingIn,
  gmailAuthError,
  onConnectGmail,
  onDisconnectGmail,
  onComposeToGmail,
  onMessagesImported,
  onSessionExpired,
}: GmailExternalPanelProps) {
  const [profile, setProfile] = useState<GmailProfileInfo | null>(null);
  const [gmailMessages, setGmailMessages] = useState<GmailMessageSummary[]>([]);
  const [selectedGmailId, setSelectedGmailId] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [autoAiOnSync, setAutoAiOnSync] = useState(true);
  const [syncingToMsn, setSyncingToMsn] = useState(false);
  const [syncResult, setSyncResult] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadGmailData = useCallback(
    async (query?: string) => {
      if (!gmailAccessToken) return;
      setLoadingInbox(true);
      setInboxError(null);
      try {
        const [prof, msgs] = await Promise.all([
          fetchGmailProfile(gmailAccessToken),
          listGmailMessages(gmailAccessToken, 12, query),
        ]);
        setProfile(prof);
        setGmailMessages(msgs);
        setSelectedGmailId((prev) =>
          prev && msgs.some((m) => m.id === prev) ? prev : msgs[0]?.id ?? null,
        );
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'No se pudo cargar la bandeja de Google Gmail.';
        setInboxError(msg);
        if (msg.includes('expiró')) {
          onSessionExpired();
        }
      } finally {
        setLoadingInbox(false);
      }
    },
    [gmailAccessToken, onSessionExpired],
  );

  useEffect(() => {
    if (gmailConnected && gmailAccessToken) {
      void loadGmailData();
    } else {
      setProfile(null);
      setGmailMessages([]);
      setSelectedGmailId(null);
    }
  }, [gmailConnected, gmailAccessToken, loadGmailData]);

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void loadGmailData(searchInput);
  };

  const selectedMsg =
    gmailMessages.find((m) => m.id === selectedGmailId) ?? null;

  const isOwnerSession = accountEmail.toLowerCase() === OWNER_EMAIL.toLowerCase();
  const activeEmailLabel = profile?.emailAddress || gmailUserEmail || '';

  const handleSyncGmailToMsn = async () => {
    if (!gmailAccessToken) return;
    setSyncingToMsn(true);
    setSyncResult(null);

    try {
      const candidates = gmailMessages.filter(
        (m) => !m.labelIds.includes('DRAFT'),
      );
      if (candidates.length === 0) {
        setSyncResult({
          type: 'error',
          text: 'No hay mensajes cargados en Gmail para sincronizar.',
        });
        return;
      }

      const importedBatch: MailMessage[] = [];
      let newInboxCount = 0;
      let aiReplyCount = 0;

      for (const msg of candidates) {
        const parsed = parseEmailAndName(msg.from);
        if (!parsed.email || !parsed.email.includes('@')) continue;

        // Evitar reimportar correos que nosotros mismos enviamos desde esta cuenta si no están en INBOX
        if (
          activeEmailLabel &&
          parsed.email === activeEmailLabel.toLowerCase() &&
          !msg.labelIds.includes('INBOX')
        ) {
          continue;
        }

        let downloadedAttachments: MailAttachment[] = [];
        if (msg.attachmentsMeta.length > 0) {
          downloadedAttachments = await downloadGmailAttachments(
            gmailAccessToken,
            msg.id,
            msg.attachmentsMeta,
          );
        }

        const res = await fetch('/api/msndigital/mail/import-gmail-inbound', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            gmailMessageId: msg.id,
            fromEmail: parsed.email,
            fromName: parsed.name,
            subject: msg.subject,
            body: msg.bodyText || msg.snippet,
            attachments: downloadedAttachments,
            autoGenerateAiReply: autoAiOnSync,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) continue;

        if (!data?.alreadyImported && data?.message) {
          importedBatch.push(data.message);
          newInboxCount += 1;
        }
        if (data?.aiReply) {
          importedBatch.push(data.aiReply);
          aiReplyCount += 1;
        }
      }

      if (importedBatch.length > 0) {
        onMessagesImported?.(importedBatch);
      }

      setSyncResult({
        type: 'success',
        text:
          newInboxCount > 0
            ? `Sincronizado con ${accountEmail}: ${newInboxCount} mensaje(s) importado(s)${
                aiReplyCount > 0
                  ? ` y ${aiReplyCount} respuesta(s) automática(s) de IA listas`
                  : ''
              }.`
            : 'Tu buzón MSNcorreodigital ya está al día con los mensajes recientes de Gmail.',
      });
    } catch (err) {
      setSyncResult({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo sincronizar Gmail con tu buzón MSNcorreodigital.',
      });
    } finally {
      setSyncingToMsn(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Connection & Bridge Header */}
      <div className="bg-slate-950/85 backdrop-blur-md border border-slate-800/90 rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <h1 className="text-base sm:text-lg font-semibold text-white flex items-center gap-2">
              <Mail className="h-5 w-5 text-cyan-400" aria-hidden="true" />
              Puente externo Google Gmail (@gmail.com)
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
              Envía correos hacia{' '}
              <span className="font-mono text-cyan-300">@gmail.com</span> mostrando tu identidad{' '}
              <span className="font-mono text-emerald-300">
                {isOwnerSession
                  ? `${OWNER_DISPLAY_HANDLE} (${OWNER_EMAIL})`
                  : accountEmail}
              </span>{' '}
              y sincroniza mensajes entrantes (con archivos e imágenes) hacia tu buzón o al soporte IA{' '}
              <span className="font-mono text-cyan-300">{SUPPORT_EMAIL}</span> /{' '}
              <span className="font-mono text-cyan-300">{SUPPORT_ALIAS_EMAIL}</span>.
            </p>
          </div>

          {gmailConnected && activeEmailLabel ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/50 text-xs text-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span className="font-mono">{activeEmailLabel}</span>
              </div>
              <button
                type="button"
                onClick={() => void onDisconnectGmail()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 border border-slate-700 hover:bg-slate-900 rounded-md transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Desconectar Gmail
              </button>
            </div>
          ) : null}
        </div>

        {!gmailConnected ? (
          <div className="rounded-lg border border-cyan-500/30 bg-slate-900/75 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-white">
                Conecta tu cuenta de Google Gmail
              </p>
              <p className="text-xs text-slate-300 leading-relaxed max-w-xl">
                Inicia sesión con tu cuenta de Google (por ejemplo{' '}
                <span className="font-mono text-cyan-300">{DEFAULT_EXTERNAL_GMAIL}</span>)
                para habilitar el envío con identidad{' '}
                <span className="font-mono text-emerald-300">{OWNER_DISPLAY_HANDLE}</span>{' '}
                y sincronizar correos entrantes hacia{' '}
                <span className="font-mono">{OWNER_EMAIL}</span>.
              </p>
              {gmailAuthError && (
                <p role="alert" className="text-xs text-rose-400 pt-1">
                  {gmailAuthError}
                </p>
              )}
            </div>

            <div className="shrink-0">
              <GoogleSignInButton
                onClick={() => void onConnectGmail(DEFAULT_EXTERNAL_GMAIL)}
                disabled={gmailLoggingIn}
                label={gmailLoggingIn ? 'Conectando...' : 'Sign in with Google'}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onComposeToGmail(
                      DEFAULT_EXTERNAL_GMAIL,
                      'Mensaje desde MSNcorreodigital',
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 rounded-md transition-all"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Enviar a @gmail.com
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onComposeToGmail(
                      DEFAULT_EXTERNAL_GMAIL,
                      `Asistencia ${SUPPORT_ALIAS_EMAIL} — MSNcorreodigital`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-cyan-200 border border-cyan-500/40 bg-slate-900/80 hover:bg-slate-800 rounded-md transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  Redactar con Soporte IA ({SUPPORT_ALIAS_EMAIL})
                </button>

                <button
                  type="button"
                  disabled={syncingToMsn || loadingInbox || gmailMessages.length === 0}
                  onClick={() => void handleSyncGmailToMsn()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-200 border border-emerald-500/50 bg-emerald-950/50 hover:bg-emerald-900/60 disabled:opacity-50 rounded-md transition-colors"
                >
                  {syncingToMsn ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Sincronizando...
                    </>
                  ) : (
                    <>
                      <Download className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      Sincronizar Gmail → Buzón {accountEmail}
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => void loadGmailData(searchInput)}
                disabled={loadingInbox}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 border border-slate-700 bg-slate-900/90 hover:bg-slate-800 rounded-md disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-cyan-400 ${loadingInbox ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Actualizar Gmail
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoAiOnSync}
                onChange={(e) => setAutoAiOnSync(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 text-cyan-400 focus:ring-cyan-400"
              />
              <span>
                Generar respuesta automática de IA ({SUPPORT_EMAIL}) al importar mensajes y adjuntos desde Gmail
              </span>
            </label>

            {syncResult && (
              <div
                role={syncResult.type === 'error' ? 'alert' : 'status'}
                className={`rounded-md border px-3 py-2 text-xs flex items-center gap-2 ${
                  syncResult.type === 'success'
                    ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
                    : 'border-rose-500/40 bg-rose-950/50 text-rose-200'
                }`}
              >
                {syncResult.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" aria-hidden="true" />
                )}
                <span>{syncResult.text}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Gmail Inbox Viewer */}
      {gmailConnected && (
        <div className="bg-slate-950/82 backdrop-blur-md border border-slate-800/90 rounded-lg overflow-hidden">
          <div className="p-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-md">
              <div className="relative flex-1">
                <Search
                  className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Buscar en Google Gmail (ej. from:example@gmail.com)..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-700 bg-slate-900/90 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loadingInbox}
                className="px-3 py-1.5 text-xs font-medium text-cyan-200 border border-slate-700 bg-slate-900 hover:bg-slate-800 rounded-md"
              >
                Buscar
              </button>
            </form>

            {profile && (
              <span className="text-xs font-mono tabular-nums text-slate-400">
                Total en Gmail: {profile.messagesTotal.toLocaleString()} mensajes
              </span>
            )}
          </div>

          {inboxError && (
            <div
              role="alert"
              className="m-3 rounded-md border border-rose-500/40 bg-rose-950/50 px-3 py-2.5 text-xs text-rose-200 flex items-center gap-2"
            >
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" aria-hidden="true" />
              <span>{inboxError}</span>
            </div>
          )}

          {loadingInbox ? (
            <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-cyan-400" aria-hidden="true" />
              Cargando correos desde Google Gmail...
            </div>
          ) : gmailMessages.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              No se encontraron correos recientes en esta búsqueda de Gmail.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[420px]">
              <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-800 divide-y divide-slate-800/80 max-h-[520px] overflow-y-auto">
                {gmailMessages.map((msg) => {
                  const isSelected = msg.id === selectedGmailId;
                  return (
                    <button
                      key={msg.id}
                      type="button"
                      onClick={() => setSelectedGmailId(msg.id)}
                      className={`w-full text-left p-3.5 transition-colors space-y-1 ${
                        isSelected
                          ? 'bg-cyan-950/40 border-l-2 border-l-cyan-400'
                          : 'hover:bg-slate-900/75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-white truncate">
                          {msg.from}
                        </span>
                        {msg.attachmentsMeta.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-300 shrink-0">
                            <Paperclip className="h-3 w-3" aria-hidden="true" />
                            {msg.attachmentsMeta.length}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-cyan-300 truncate">
                        {msg.subject}
                      </p>
                      <p className="text-[11px] text-slate-400 line-clamp-2">
                        {msg.snippet}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-7 p-5 flex flex-col space-y-4">
                {selectedMsg ? (
                  <>
                    <div className="border-b border-slate-800 pb-3 space-y-1">
                      <h2 className="text-base font-semibold text-white">
                        {selectedMsg.subject}
                      </h2>
                      <p className="text-xs text-slate-300 font-mono break-all">
                        De: {selectedMsg.from}
                      </p>
                      {selectedMsg.to && (
                        <p className="text-xs text-slate-400 font-mono break-all">
                          Para: {selectedMsg.to}
                        </p>
                      )}
                      {selectedMsg.replyTo && (
                        <p className="text-xs text-cyan-300 font-mono break-all">
                          Reply-To: {selectedMsg.replyTo}
                        </p>
                      )}
                      {selectedMsg.attachmentsMeta.length > 0 && (
                        <p className="text-xs text-emerald-300 font-mono">
                          Adjuntos detectados: {selectedMsg.attachmentsMeta.map((a) => a.filename).join(', ')}
                        </p>
                      )}
                      {selectedMsg.date && (
                        <p className="text-[11px] text-slate-500 font-mono">
                          {selectedMsg.date}
                        </p>
                      )}
                    </div>

                    <div className="text-xs sm:text-sm text-slate-200 whitespace-pre-wrap leading-relaxed max-h-[340px] overflow-y-auto">
                      {selectedMsg.bodyText || selectedMsg.snippet}
                    </div>

                    <div className="pt-3 border-t border-slate-800 flex justify-end">
                      {(() => {
                        const emailMatch = /([a-zA-Z0-9._%+-]+@gmail\.com)/i.exec(
                          selectedMsg.from,
                        );
                        const replyAddress = emailMatch
                          ? emailMatch[1].toLowerCase()
                          : DEFAULT_EXTERNAL_GMAIL;
                        return (
                          <button
                            type="button"
                            onClick={() =>
                              onComposeToGmail(
                                replyAddress,
                                selectedMsg.subject.startsWith('Re:')
                                  ? selectedMsg.subject
                                  : `Re: ${selectedMsg.subject}`,
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 rounded-md"
                          >
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            Responder a {replyAddress}
                          </button>
                        );
                      })()}
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                    Selecciona un correo de Gmail para leerlo aquí.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
