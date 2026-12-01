import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Fingerprint,
  Loader2,
  ScanFace,
  ShieldCheck,
} from 'lucide-react';
import { PublicAccount } from '../shared/msndigital';

type BiometricMethod = 'fingerprint' | 'face';
type BiometricStage = 'waiting' | 'scanning' | 'verified' | 'failed';

interface BiometricVerificationStepProps {
  account: PublicAccount;
  onComplete: () => void;
  onCancel: () => void;
}

export function BiometricVerificationStep({
  account,
  onComplete,
  onCancel,
}: BiometricVerificationStepProps) {
  const [method, setMethod] = useState<BiometricMethod>('fingerprint');
  const [stage, setStage] = useState<BiometricStage>('waiting');
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState(
    'Esperando entrada biométrica para completar el inicio de sesión.',
  );

  const timersRef = useRef<number[]>([]);

  const clearScheduledTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearScheduledTimers();
    };
  }, []);

  const handleMethodChange = (nextMethod: BiometricMethod) => {
    if (stage === 'scanning' || stage === 'verified') return;
    clearScheduledTimers();
    setMethod(nextMethod);
    setStage('waiting');
    setProgress(0);
    setStatusMessage(
      nextMethod === 'fingerprint'
        ? 'Coloca tu huella en el sensor simulado para verificar tu identidad.'
        : 'Alinea tu rostro frente al marco de escaneo simulado para continuar.',
    );
  };

  const triggerBiometricSequence = (simulateFailure = false) => {
    if (stage === 'scanning' || stage === 'verified') return;
    clearScheduledTimers();
    setStage('scanning');
    setProgress(18);
    setStatusMessage(
      method === 'fingerprint'
        ? 'Activando lector de huella dactilar...'
        : 'Iniciando cámara y malla de reconocimiento facial...',
    );

    const t1 = window.setTimeout(() => {
      setProgress(54);
      setStatusMessage(
        method === 'fingerprint'
          ? 'Analizando crestas y puntos biométricos...'
          : 'Mapeando geometría facial y profundidad...',
      );
    }, 550);

    const t2 = window.setTimeout(() => {
      setProgress(86);
      setStatusMessage('Contrastando firma biométrica con tu cuenta...');
    }, 1150);

    const t3 = window.setTimeout(() => {
      if (simulateFailure) {
        setStage('failed');
        setProgress(0);
        setStatusMessage(
          method === 'fingerprint'
            ? 'Lectura de huella incompleta. Intenta tocar el sensor nuevamente.'
            : 'No se pudo confirmar el rostro. Vuelve a iniciar el escaneo facial.',
        );
        return;
      }

      setProgress(100);
      setStage('verified');
      setStatusMessage('Verificación biométrica aprobada. Abriendo tu correo...');
      const t4 = window.setTimeout(() => {
        onComplete();
      }, 650);
      timersRef.current.push(t4);
    }, 1750);

    timersRef.current.push(t1, t2, t3);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-cyan-300 font-medium">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>Paso 2 de 2 · Verificación biométrica</span>
          </div>
          <h2 className="text-lg font-semibold text-white">
            Confirma tu identidad biométrica
          </h2>
          <p className="text-xs text-slate-400">
            Credenciales validadas para{' '}
            <span className="font-mono text-cyan-300">{account.email}</span>. Completa la secuencia biométrica simulada para acceder.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            clearScheduledTimers();
            onCancel();
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Cancelar acceso
        </button>
      </div>

      {/* Method Selector */}
      <div
        role="tablist"
        aria-label="Método de verificación biométrica"
        className="grid grid-cols-2 gap-1 p-1 bg-slate-900 border border-slate-800 rounded-md"
      >
        <button
          type="button"
          role="tab"
          aria-selected={method === 'fingerprint'}
          disabled={stage === 'scanning' || stage === 'verified'}
          onClick={() => handleMethodChange('fingerprint')}
          className={`inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
            method === 'fingerprint'
              ? 'bg-slate-800 text-cyan-300 shadow-xs'
              : 'text-slate-400 hover:text-slate-200'
          } disabled:opacity-60`}
        >
          <Fingerprint className="h-4 w-4 shrink-0" aria-hidden="true" />
          Huella dactilar
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={method === 'face'}
          disabled={stage === 'scanning' || stage === 'verified'}
          onClick={() => handleMethodChange('face')}
          className={`inline-flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
            method === 'face'
              ? 'bg-slate-800 text-emerald-300 shadow-xs'
              : 'text-slate-400 hover:text-slate-200'
          } disabled:opacity-60`}
        >
          <ScanFace className="h-4 w-4 shrink-0" aria-hidden="true" />
          Escaneo facial
        </button>
      </div>

      {/* Interactive Biometric Sensor Stage */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-6 flex flex-col items-center text-center space-y-5">
        <button
          type="button"
          onClick={() => triggerBiometricSequence(false)}
          disabled={stage === 'scanning' || stage === 'verified'}
          aria-label={
            method === 'fingerprint'
              ? 'Tocar sensor de huella dactilar para verificar'
              : 'Iniciar escaneo facial simulado para verificar'
          }
          className={`group relative flex h-32 w-32 items-center justify-center rounded-full border-2 transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400 ${
            stage === 'verified'
              ? 'border-emerald-400 bg-emerald-950/50 text-emerald-300'
              : stage === 'failed'
                ? 'border-rose-500/80 bg-rose-950/40 text-rose-300 hover:border-rose-400'
                : stage === 'scanning'
                  ? 'border-cyan-400 bg-cyan-950/40 text-cyan-300'
                  : 'border-cyan-500/50 bg-slate-950 text-cyan-300 hover:border-cyan-300 hover:scale-[1.02] active:scale-[0.98]'
          }`}
        >
          {stage === 'scanning' && (
            <motion.span
              aria-hidden="true"
              initial={{ opacity: 0.3, scale: 0.92 }}
              animate={{ opacity: [0.35, 0.9, 0.35], scale: [0.95, 1.08, 0.95] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-cyan-400/70"
            />
          )}

          {stage === 'verified' ? (
            <CheckCircle2 className="h-14 w-14 text-emerald-400" aria-hidden="true" />
          ) : stage === 'failed' ? (
            <AlertCircle className="h-14 w-14 text-rose-400" aria-hidden="true" />
          ) : method === 'fingerprint' ? (
            <Fingerprint
              className={`h-14 w-14 transition-transform duration-200 ${
                stage === 'scanning' ? 'scale-105 text-cyan-300' : 'group-hover:scale-105'
              }`}
              aria-hidden="true"
            />
          ) : (
            <ScanFace
              className={`h-14 w-14 transition-transform duration-200 ${
                stage === 'scanning' ? 'scale-105 text-emerald-300' : 'group-hover:scale-105'
              }`}
              aria-hidden="true"
            />
          )}
        </button>

        <div className="w-full max-w-sm space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span
              className={
                stage === 'verified'
                  ? 'font-semibold text-emerald-300'
                  : stage === 'failed'
                    ? 'font-semibold text-rose-300'
                    : 'font-medium text-slate-200'
              }
            >
              {stage === 'waiting'
                ? 'Listo para leer entrada biométrica'
                : stage === 'scanning'
                  ? 'Escaneando...'
                  : stage === 'verified'
                    ? 'Identidad confirmada'
                    : 'Lectura no reconocida'}
            </span>
            <span className="font-mono tabular-nums text-cyan-300">
              {progress}%
            </span>
          </div>

          <div
            aria-hidden="true"
            className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800"
          >
            <div
              className={`h-full origin-left transition-transform duration-300 ease-out ${
                stage === 'verified'
                  ? 'bg-emerald-400'
                  : stage === 'failed'
                    ? 'bg-rose-500'
                    : 'bg-gradient-to-r from-cyan-400 to-emerald-400'
              }`}
              style={{ transform: `scaleX(${progress / 100})` }}
            />
          </div>

          <p role="status" className="text-xs text-slate-300 leading-relaxed">
            {statusMessage}
          </p>
        </div>

        <div className="w-full max-w-sm flex flex-col gap-2.5 pt-1">
          {stage === 'verified' ? (
            <button
              type="button"
              onClick={() => {
                clearScheduledTimers();
                onComplete();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-md transition-colors whitespace-nowrap"
            >
              Entrar a MSNcorreodigital
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={stage === 'scanning'}
                onClick={() => triggerBiometricSequence(false)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 disabled:opacity-60 rounded-md transition-all whitespace-nowrap"
              >
                {stage === 'scanning' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Verificando biometría...
                  </>
                ) : stage === 'failed' ? (
                  <>
                    {method === 'fingerprint' ? (
                      <Fingerprint className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ScanFace className="h-4 w-4" aria-hidden="true" />
                    )}
                    Reintentar verificación biométrica
                  </>
                ) : method === 'fingerprint' ? (
                  <>
                    <Fingerprint className="h-4 w-4" aria-hidden="true" />
                    Simular lectura de huella
                  </>
                ) : (
                  <>
                    <ScanFace className="h-4 w-4" aria-hidden="true" />
                    Simular escaneo facial
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={stage === 'scanning'}
                onClick={() => triggerBiometricSequence(true)}
                className="text-xs font-medium text-slate-400 hover:text-slate-200 disabled:opacity-50 transition-colors"
              >
                Simular fallo de lectura biométrica
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
