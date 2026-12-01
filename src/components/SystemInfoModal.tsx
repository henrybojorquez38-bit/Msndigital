import { useState } from 'react';
import {
  Bot,
  ExternalLink,
  HelpCircle,
  Info,
  Lock,
  Mail,
  MessageSquare,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';

interface SystemInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenChatBot?: () => void;
}

export function SystemInfoModal({ isOpen, onClose, onOpenChatBot }: SystemInfoModalProps) {
  const [activeTab, setActiveTab] = useState<'info' | 'help_chat' | 'security_age'>('info');
  const [chatQuery, setChatQuery] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'grok'; text: string }>>([
    {
      sender: 'grok',
      text: '¡Hola! Soy tu asistente de IA impulsado por Grok xAI para la plataforma MSNcorreodigital. ¿En qué puedo ayudarte hoy sobre tu cuenta, seguridad o funciones?',
    },
  ]);
  const [isAskingGrok, setIsAskingGrok] = useState(false);

  if (!isOpen) return null;

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const q = chatQuery.trim();
    if (!q) return;

    const userMsg = { sender: 'user' as const, text: q };
    setChatMessages((prev) => [...prev, userMsg]);
    setChatQuery('');
    setIsAskingGrok(true);

    window.setTimeout(() => {
      let replyText = `Entendido sobre "${q}". En MSNcorreodigital garantizamos una sola cuenta @msndigital.com con cifrado de seguridad avanzado, notificaciones en tiempo real, escáner láser de red neón y códigos de verificación de 6 dígitos.`;
      
      const lower = q.toLowerCase();
      if (lower.includes('edad') || lower.includes('tutor') || lower.includes('padre')) {
        replyText = 'Requisito de edad: Si no cumples con el requisito de edad para administrar tu propia cuenta, debes contar con el permiso de tu tutor legal, padre o madre. Los padres o tutores son responsables de la actividad del menor en los servicios.';
      } else if (lower.includes('curp') || lower.includes('registro')) {
        replyText = 'Para registrar tu cuenta requieres: nombre completo, fecha de nacimiento, CURP de 18 caracteres, país de origen (México por defecto), celular, domicilio y contraseña de mínimo 8 caracteres con una letra y un número.';
      } else if (lower.includes('soporte') || lower.includes('contraseña')) {
        replyText = 'Puedes cambiar tu contraseña validando tu contraseña actual o solicitando un código hexadecimal de 16 dígitos a soportemsn@msndigital.com con tu CURP.';
      }

      setChatMessages((prev) => [...prev, { sender: 'grok', text: replyText }]);
      setIsAskingGrok(false);
    }, 700);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="system-info-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 sm:p-6 overflow-y-auto animate-in fade-in"
    >
      <div className="relative w-full max-w-4xl rounded-2xl border border-cyan-500/50 bg-[#040d1a] shadow-[0_0_50px_rgba(7,255,255,0.25)] overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-cyan-500/30 bg-slate-950/90 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/50 bg-cyan-950/60 text-cyan-300">
              <Info className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="system-info-title" className="text-base sm:text-lg font-bold text-white tracking-wide">
                Información del Sistema y Funciones de la Plataforma
              </h2>
              <p className="text-xs font-mono text-cyan-300">
                MSNcorreodigital · Red Neón y Asistencia Inteligente Grok xAI
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal de información"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/60 px-6 gap-2 sm:gap-4 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('info')}
            className={`flex items-center gap-2 py-3 px-4 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'info'
                ? 'border-cyan-400 text-cyan-300 bg-cyan-950/30'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Info className="h-4 w-4" />
            inf.del sistema
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('help_chat');
              if (onOpenChatBot) onOpenChatBot();
            }}
            className={`flex items-center gap-2 py-3 px-4 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'help_chat'
                ? 'border-blue-400 text-blue-300 bg-blue-950/30'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Bot className="h-4 w-4 text-blue-400" />
            Chatbot de ayuda con IA (Grok xAI)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('security_age')}
            className={`flex items-center gap-2 py-3 px-4 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'security_age'
                ? 'border-emerald-400 text-emerald-300 bg-emerald-950/30'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            seguridad y requisitos de edad
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-slate-200 text-xs sm:text-sm">
          {activeTab === 'info' && (
            <div className="space-y-6">
              {/* Sección 1: Cuenta e identidad */}
              <div className="rounded-xl border border-cyan-500/30 bg-slate-900/60 p-4 space-y-3">
                <div className="flex items-center gap-2 text-cyan-300 font-bold font-mono text-sm">
                  <UserCheck className="h-4 w-4 text-cyan-400" />
                  A. Cuenta e identidad (@msndigital.com)
                </div>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-300 text-xs">
                  <li><strong className="text-white">Usuario:</strong> Nombre de usuario con terminación obligatoria <span className="font-mono text-cyan-300">@msndigital.com</span>. Acceso rápido opcional con <span className="font-mono text-cyan-300">msn@msn.com</span> o cuenta oficial <span className="font-mono text-cyan-300">scaner18@msndigital.com</span>.</li>
                  <li><strong className="text-white">Datos personales:</strong> Nombre completo, fecha de nacimiento, CURP (18 caracteres verificados), país de origen (por defecto México), número de celular y domicilio.</li>
                  <li><strong className="text-white">Contraseña y Seguridad:</strong> Mínimo 8 caracteres, al menos una letra y un número + confirmación. Segunda forma de acceso opcional mediante bloqueo de pantalla del dispositivo (PIN, huella digital o reconocimiento facial vía WebAuthn).</li>
                  <li><strong className="text-white">Gestión de sesión:</strong> Visualización de nombre y correo en el header, ajustes de perfil (cambiar foto o tomar con cámara), historial de inicio de sesión, cambiar de cuenta, crear otra cuenta y cerrar sesión.</li>
                </ul>
              </div>

              {/* Sección 2: Buscar y abrir correos */}
              <div className="rounded-xl border border-cyan-500/30 bg-slate-900/60 p-4 space-y-3">
                <div className="flex items-center gap-2 text-cyan-300 font-bold font-mono text-sm">
                  <Mail className="h-4 w-4 text-cyan-400" />
                  B. Búsqueda y gestión de mensajes
                </div>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-300 text-xs">
                  <li><strong className="text-white">Barra de búsqueda:</strong> Filtra de forma instantánea los correos en la bandeja por remitente, asunto o palabras clave.</li>
                  <li><strong className="text-white">Carpetas cerradas:</strong> Los correos llegan cerrados en su carpeta con el logotipo de tarjeta de correo neón y letras MSN. Al tocar la barra del mensaje, se abre para leer el contenido, ver quién lo envió e incluye una línea para redactar el asunto y responder.</li>
                  <li><strong className="text-white">Traducción y Voz (🔊):</strong> Cada correo abierto cuenta con un botón de traducción (español e inglés) y un botón de síntesis de voz (🔊) para escuchar el texto leído en el idioma seleccionado.</li>
                </ul>
              </div>

              {/* Sección 3: Redactar / Enviar correo */}
              <div className="rounded-xl border border-cyan-500/30 bg-slate-900/60 p-4 space-y-3">
                <div className="flex items-center gap-2 text-cyan-300 font-bold font-mono text-sm">
                  <Sparkles className="h-4 w-4 text-emerald-400" />
                  C. Redactar / Enviar correo y Apps Conectadas
                </div>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-300 text-xs">
                  <li><strong className="text-white">Composición:</strong> Remitente (<span className="font-mono text-cyan-300">De</span>) automático con tu cuenta; destinatario (<span className="font-mono text-cyan-300">Para</span>) para cualquier usuario o correo; asunto opcional; cuerpo de texto y opción para adjuntar archivos, fotos y videos.</li>
                  <li><strong className="text-white">Destinos especiales:</strong> Envía a cuentas <span className="font-mono text-cyan-300">@msndigital.com</span> o a cuentas de IA como <span className="font-mono text-cyan-300">informaciónIAmsn@msndigital.com</span> y <span className="font-mono text-cyan-300">soportemsn@msndigital.com</span>.</li>
                  <li><strong className="text-white">Ecosistema Mis Apps:</strong> Promesa central *"Una sola cuenta @msndigital.com para crear y acceder a todas tus aplicaciones"*. Sección con contador (ej. 0/3), vinculación y acceso directo mediante códigos de verificación de 6 dígitos enviados a tu bandeja, organizadas en categorías de menú (Gestión, Finanzas, Personalizable).</li>
                </ul>
              </div>

              {/* Sección 4: Notificaciones y Pantalla de bienvenida */}
              <div className="rounded-xl border border-cyan-500/30 bg-slate-900/60 p-4 space-y-3">
                <div className="flex items-center gap-2 text-cyan-300 font-bold font-mono text-sm">
                  <Smartphone className="h-4 w-4 text-cyan-400" />
                  D. Notificaciones, IA y Pantalla de Bienvenida
                </div>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-300 text-xs">
                  <li><strong className="text-white">Notificaciones en tiempo real:</strong> Botón de campana con contador y tarjetas emergentes flotantes con sobre azul neón. Opción de <span className="font-mono text-cyan-300">"Probar notificación en tiempo real"</span> desde el menú de Opciones.</li>
                  <li><strong className="text-white">Pantalla de bienvenida / Splash:</strong> Fondo interactivo con escáner láser activo ("ESCANEO ACTIVO - RED NEÓN MSN DIGITAL") que al descender ilumina la marca <span className="font-mono text-rose-400">MSNCORREO</span> con luces futuristas en rojo neón, naranja y amarillo.</li>
                  <li><strong className="text-white">Enlaces de ayuda rápida:</strong> Accede al <button type="button" onClick={() => setActiveTab('help_chat')} className="text-blue-400 underline font-semibold">chatbot digital de ayuda con IA</button> y revisa los <button type="button" onClick={() => setActiveTab('security_age')} className="text-emerald-400 underline font-semibold">requisitos de seguridad y edad</button>.</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'help_chat' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-blue-500/40 bg-blue-950/20 p-4 flex items-start gap-3">
                <Bot className="h-6 w-6 text-blue-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-bold text-white">Chatbot digital de ayuda con IA (Grok xAI)</p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Pregúntame cualquier duda sobre el funcionamiento de tu cuenta <span className="font-mono text-cyan-300">@msndigital.com</span>, recuperación de contraseña, requisitos CURP o configuración de aplicaciones conectadas. Obtendrás respuestas en tiempo real.
                  </p>
                </div>
              </div>

              {/* Chat Messages Container */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-4 h-72 sm:h-80 overflow-y-auto space-y-3">
                {chatMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.sender === 'grok' && (
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-950 border border-blue-500/50 text-blue-300 shrink-0">
                        <Bot className="h-4 w-4" />
                      </div>
                    )}
                    <div
                      className={`max-w-[80%] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ${
                        msg.sender === 'user'
                          ? 'bg-cyan-600 text-white rounded-br-none'
                          : 'bg-slate-900 border border-slate-800 text-slate-100 rounded-bl-none'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}
                {isAskingGrok && (
                  <div className="flex items-center gap-2 text-xs text-blue-400 font-mono italic">
                    <span className="h-2 w-2 rounded-full bg-blue-400 animate-ping" />
                    Grok xAI está procesando tu respuesta en tiempo real...
                  </div>
                )}
              </div>

              {/* Chat Input Form */}
              <form onSubmit={handleSendChat} className="flex gap-2">
                <input
                  type="text"
                  value={chatQuery}
                  onChange={(e) => setChatQuery(e.target.value)}
                  placeholder="Escribe tu pregunta para el chatbot de Grok xAI..."
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:border-blue-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isAskingGrok || !chatQuery.trim()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-blue-500 to-cyan-500 text-slate-950 font-bold text-xs hover:from-blue-400 hover:to-cyan-400 disabled:opacity-50 transition-all shrink-0"
                >
                  <MessageSquare className="h-4 w-4" />
                  Preguntar
                </button>
              </form>
            </div>
          )}

          {activeTab === 'security_age' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-4 space-y-3">
                <div className="flex items-center gap-2 text-emerald-300 font-bold font-mono text-sm">
                  <ShieldCheck className="h-5 w-5 text-emerald-400" />
                  Seguridad y Requisitos de edad para cuentas MSN Digital
                </div>
                <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  <p>
                    <strong className="text-white">Requisitos de edad:</strong> Si no cumple con el requisito de edad para administrar su propia Cuenta de MSN Digital, debe contar con el permiso de su tutor legal, padre o madre para usar una Cuenta. Asegúrese de que su tutor legal, padre o madre lean estas condiciones con usted.
                  </p>
                  <p>
                    Si es un padre, madre o tutor legal y le permite a su hijo usar los servicios, se aplicarán estas condiciones a usted, y usted será responsable de la actividad que realice el niño en los servicios.
                  </p>
                  <p>
                    Algunos servicios de MSN Digital y de Google tienen requisitos de edad adicionales, según se describe en las políticas y condiciones adicionales específicas de los servicios.
                  </p>
                  <div className="pt-3 border-t border-emerald-500/30 flex items-center gap-2 text-xs font-mono text-emerald-300">
                    <Lock className="h-4 w-4 text-emerald-400" />
                    [ CIFTRADO DE SEGURIDAD EXTREMO · SOPORTE: soportemsn@msndigital.com ]
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="border-t border-slate-800 bg-slate-950/90 px-6 py-3.5 flex items-center justify-between">
          <p className="text-[11px] font-mono text-slate-400">
            Soporte oficial: <span className="text-cyan-300">soportemsn@msndigital.com</span>
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
