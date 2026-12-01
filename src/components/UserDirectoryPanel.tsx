import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileJson,
  Loader2,
  Search,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { DirectoryUserRecord, OWNER_EMAIL } from '../shared/msndigital';

interface UserDirectoryPanelProps {
  token: string;
  currentEmail: string;
  onBack: () => void;
  onUnauthorized: () => void;
}

interface LookupLogEntry {
  id: string;
  timestamp: string;
  emailQuery: string;
  ok: boolean;
  output: string;
}

export function UserDirectoryPanel({
  token,
  currentEmail,
  onBack,
  onUnauthorized,
}: UserDirectoryPanelProps) {
  const [queryEmail, setQueryEmail] = useState(currentEmail);
  const [directoryUsers, setDirectoryUsers] = useState<DirectoryUserRecord[]>([]);
  const [isAdmin, setIsAdmin] = useState(
    currentEmail.toLowerCase() === OWNER_EMAIL.toLowerCase(),
  );
  const [loadingList, setLoadingList] = useState(true);
  const [lookingUp, setLookingUp] = useState(false);
  const [selectedUser, setSelectedUser] = useState<DirectoryUserRecord | null>(
    null,
  );
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [logs, setLogs] = useState<LookupLogEntry[]>([]);
  const [copiedJson, setCopiedJson] = useState(false);

  const authHeaders = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
    }),
    [token],
  );

  const appendLog = useCallback(
    (emailQuery: string, ok: boolean, output: string) => {
      const entry: LookupLogEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        emailQuery,
        ok,
        output,
      };
      setLogs((prev) => [entry, ...prev].slice(0, 15));
    },
    [],
  );

  const getUser = useCallback(
    async (targetEmail: string) => {
      const cleaned = targetEmail.trim();
      setLookupError(null);
      if (!cleaned) {
        const msg = 'Ingresa un correo electrónico para consultar.';
        setLookupError(msg);
        return;
      }

      setLookingUp(true);
      try {
        const res = await fetch(
          `/api/msndigital/directory/users/get?email=${encodeURIComponent(cleaned)}`,
          { headers: authHeaders },
        );

        if (res.status === 401) {
          onUnauthorized();
          return;
        }

        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.user) {
          const errMessage =
            data?.error ?? `Error HTTP ${res.status} al consultar el usuario.`;
          throw new Error(errMessage);
        }

        const user = data.user as DirectoryUserRecord;
        const jsonText = JSON.stringify(user, null, 2);
        console.log('User data:\n %s', jsonText);
        setSelectedUser(user);
        appendLog(cleaned, true, `User data:\n${jsonText}`);
      } catch (err) {
        const errMsg =
          err instanceof Error ? err.message : 'Error desconocido en consulta.';
        console.log('Failed with error %s', errMsg);
        setLookupError(errMsg);
        appendLog(cleaned, false, `Failed with error ${errMsg}`);
      } finally {
        setLookingUp(false);
      }
    },
    [appendLog, authHeaders, onUnauthorized],
  );

  useEffect(() => {
    let cancelled = false;
    setLoadingList(true);
    fetch('/api/msndigital/directory/users', { headers: authHeaders })
      .then(async (res) => {
        if (res.status === 401) {
          onUnauthorized();
          return null;
        }
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (cancelled || !data) return;
        setIsAdmin(Boolean(data.isAdmin));
        if (Array.isArray(data.users)) {
          setDirectoryUsers(data.users);
          const ownMatch = data.users.find(
            (u: DirectoryUserRecord) =>
              u.primaryEmail.toLowerCase() === currentEmail.toLowerCase(),
          );
          if (ownMatch) {
            setSelectedUser(ownMatch);
            appendLog(
              ownMatch.primaryEmail,
              true,
              `User data:\n${JSON.stringify(ownMatch, null, 2)}`,
            );
          }
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });

    return () => {
      cancelled = true;
    };
  }, [appendLog, authHeaders, currentEmail, onUnauthorized]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void getUser(queryEmail);
  };

  const formattedJson = useMemo(
    () => (selectedUser ? JSON.stringify(selectedUser, null, 2) : ''),
    [selectedUser],
  );

  const handleCopyJson = async () => {
    if (!formattedJson) return;
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      setCopiedJson(false);
    }
  };

  const handleDownloadJson = () => {
    if (!selectedUser || !formattedJson) return;
    const blob = new Blob([formattedJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedUser.primaryEmail.replace(/[^a-z0-9._-]/gi, '_')}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-950/82 backdrop-blur-md border border-slate-800/90 rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <h1 className="text-base sm:text-lg font-semibold text-white">
              Directorio de usuarios · Consulta por correo (getUser)
            </h1>
            <p className="text-xs text-slate-400">
              {isAdmin
                ? 'Modo administrador propietario activo: consulta cualquier cuenta @msndigital.com por correo y visualiza todos sus datos en formato JSON.'
                : `Consulta los datos completos de tu cuenta (${currentEmail}) en formato JSON. Solo la cuenta administradora (${OWNER_EMAIL}) puede consultar otros usuarios.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0"
          >
            Volver a mensajes
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={queryEmail}
              onChange={(e) => setQueryEmail(e.target.value)}
              placeholder="Ej. scaner18@msndigital.com o msn@msn.com"
              aria-label="Correo del usuario a consultar"
              className="w-full rounded-md border border-slate-700 bg-slate-900/90 pl-9 pr-3.5 py-2.5 text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
            />
          </div>
          <button
            type="submit"
            disabled={lookingUp}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 disabled:opacity-60 rounded-md whitespace-nowrap shrink-0 transition-colors"
          >
            {lookingUp ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Consultando...
              </>
            ) : (
              <>
                <FileJson className="h-4 w-4" aria-hidden="true" />
                Consultar usuario (JSON)
              </>
            )}
          </button>
        </form>

        {lookupError && (
          <div
            role="alert"
            className="rounded-md border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-xs text-rose-200 flex items-center gap-2"
          >
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" aria-hidden="true" />
            <span>Failed with error: {lookupError}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Accessible directory accounts */}
        <div className="lg:col-span-4 bg-slate-950/82 backdrop-blur-md border border-slate-800/90 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-semibold text-white">
              Cuentas accesibles
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {directoryUsers.length} total
            </span>
          </div>

          {loadingList ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-cyan-400" aria-hidden="true" />
              Cargando directorio...
            </div>
          ) : directoryUsers.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No hay cuentas disponibles para listar.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/80 max-h-[420px] overflow-y-auto">
              {directoryUsers.map((u) => {
                const isSelected =
                  selectedUser?.id === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setQueryEmail(u.primaryEmail);
                      void getUser(u.primaryEmail);
                    }}
                    className={`w-full text-left py-3 px-2.5 rounded-md transition-colors flex items-start gap-3 ${
                      isSelected
                        ? 'bg-cyan-950/45 text-white'
                        : 'hover:bg-slate-900/90 text-slate-200'
                    }`}
                  >
                    <User
                      className={`h-4 w-4 mt-0.5 shrink-0 ${
                        u.isAdmin ? 'text-emerald-400' : 'text-cyan-400'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs font-semibold text-white truncate">
                        {u.name.fullName}
                      </p>
                      <p className="text-xs font-mono text-cyan-300 truncate">
                        {u.primaryEmail}
                      </p>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                        {u.isAdmin ? 'Administrador' : 'Usuario'} · {u.stats.messagesCount} correos · {u.stats.appsCount} apps
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Structured summary + Formatted JSON output + Execution console */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-slate-950/82 backdrop-blur-md border border-slate-800/90 rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Datos del usuario (JSON)
                </h2>
                <p className="text-xs font-mono text-slate-400 mt-0.5">
                  {selectedUser
                    ? `${selectedUser.primaryEmail} · ${selectedUser.kind}`
                    : 'Selecciona o busca una cuenta por correo'}
                </p>
              </div>

              {selectedUser && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyJson()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-cyan-200 border border-cyan-500/40 bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap"
                  >
                    {copiedJson ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copiar JSON
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 rounded-md whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Descargar .json
                  </button>
                </div>
              )}
            </div>

            {selectedUser ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-b border-slate-800 pb-4 text-xs">
                  <div>
                    <p className="text-slate-400">Nombre</p>
                    <p className="font-semibold text-white truncate mt-0.5">
                      {selectedUser.name.fullName}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">País</p>
                    <p className="font-medium text-slate-100 mt-0.5">
                      {selectedUser.countryOfOrigin}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Correos / Apps</p>
                    <p className="font-mono tabular-nums text-cyan-300 mt-0.5">
                      {selectedUser.stats.messagesCount} / {selectedUser.stats.appsCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Rol</p>
                    <p className="inline-flex items-center gap-1 font-medium text-emerald-300 mt-0.5">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      {selectedUser.isAdmin ? 'Admin' : 'Estándar'}
                    </p>
                  </div>
                </div>

                <pre className="rounded-md border border-slate-800 bg-slate-900/90 p-4 text-xs font-mono text-cyan-200 overflow-x-auto max-h-[380px] leading-relaxed">
                  {formattedJson}
                </pre>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                Ejecuta una consulta por correo para inspeccionar el objeto JSON completo del usuario.
              </div>
            )}
          </div>

          {/* Execution Log (mirrors console.log("User data:\n %s", JSON.stringify(user, null, 2)) / catch error) */}
          <div className="bg-slate-950/82 backdrop-blur-md border border-slate-800/90 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-xs font-semibold text-slate-200">
                Registro de ejecución getUser()
              </h3>
              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLogs([])}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Limpiar registro
                </button>
              )}
            </div>

            {logs.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                Sin ejecuciones registradas en esta sesión.
              </p>
            ) : (
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-md border border-slate-800 bg-slate-900/75 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                      <span
                        className={
                          entry.ok ? 'text-emerald-400' : 'text-rose-400'
                        }
                      >
                        {entry.ok ? 'OK' : 'ERROR'} · getUser("{entry.emailQuery}")
                      </span>
                      <span className="text-slate-400">{entry.timestamp}</span>
                    </div>
                    <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto max-h-32 whitespace-pre-wrap">
                      {entry.output}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
