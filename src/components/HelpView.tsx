import React, {useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Cpu,
  ExternalLink,
  HelpCircle,
  Info,
  ListChecks,
  PlugZap,
  Sparkles,
  Wifi,
} from 'lucide-react';
import {
  DEFAULT_ESP32_CONFIG,
  loadEsp32Config,
  saveEsp32Config,
} from '../lib/esp32';
import type {Esp32Config} from '../types/meep';
import {ProbeIcon} from './MeepIcons';
import {PWAInstallButton} from './PWAInstallButton';

interface HelpViewProps {
  esp32Config?: Esp32Config;
  onUpdateEsp32Config?: (next: Esp32Config) => void;
  onGoMeasure: () => void;
}

export const HelpView: React.FC<HelpViewProps> = ({
  esp32Config: propConfig,
  onUpdateEsp32Config,
  onGoMeasure,
}) => {
  const [espConfig, setEspConfig] = useState<Esp32Config>(
    () => propConfig || loadEsp32Config(),
  );
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveEsp = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = saveEsp32Config(espConfig);
    setEspConfig(saved);
    onUpdateEsp32Config?.(saved);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleResetEsp = () => {
    const saved = saveEsp32Config(DEFAULT_ESP32_CONFIG);
    setEspConfig(saved);
    onUpdateEsp32Config?.(saved);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const StepList = ({items}: {items: string[]}) => (
    <ol className="space-y-2.5 text-sm text-[#263238]">
      {items.map((text, idx) => (
        <li key={idx} className="flex items-start gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#17324D] text-xs font-extrabold text-white mt-0.5">
            {idx + 1}
          </span>
          <span>{text}</span>
        </li>
      ))}
    </ol>
  );

  const Section = ({
    icon,
    title,
    children,
    defaultOpen = false,
  }: {
    icon: React.ReactNode;
    title: string;
    children: React.ReactNode;
    defaultOpen?: boolean;
  }) => (
    <details
      open={defaultOpen}
      className="group rounded-[18px] border border-[#E1E3DA] bg-white"
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3.5 font-extrabold text-[#17324D] min-h-[56px]">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E0F1EF] text-[#2A9D8F]">
          {icon}
        </span>
        <span className="flex-1 text-[15px]">{title}</span>
        <ChevronRight className="h-5 w-5 shrink-0 text-[#55656D] transition-transform group-open:rotate-90" />
      </summary>
      <div className="px-4 pb-4 pt-1">{children}</div>
    </details>
  );

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-[#17324D]">
          Ayuda y conexión ESP32
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onGoMeasure}
          className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#17324D] px-5 py-3.5 text-base font-extrabold text-white hover:bg-[#10253a] min-h-[54px]"
        >
          <ProbeIcon size={22} />
          <span>Ir a medir</span>
        </button>

        <a
          href={espConfig.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2A9D8F] px-5 py-3.5 text-base font-extrabold text-white hover:bg-[#23867a] min-h-[54px]"
        >
          <Wifi className="h-5 w-5 shrink-0" />
          <span>Abrir {espConfig.url}</span>
          <ExternalLink className="h-4 w-4 shrink-0" />
        </a>
      </div>

      <PWAInstallButton variant="card" />

      <Section
        icon={<Wifi className="h-5 w-5" />}
        title="Cómo conectarse al medidor ESP32 (192.168.4.1)"
        defaultOpen
      >
        <StepList
          items={[
            'Enciende tu dispositivo MEEP (ESP32 + Arduino Nano) y comprueba su batería.',
            `En tu teléfono o computador, conéctate a la red Wi-Fi "${espConfig.ssid}" usando la clave "${espConfig.password}".`,
            `Pulsa el enlace "${espConfig.url}" en la pestaña Medir para abrir la pantalla en vivo del receptor Arduino.`,
            'Observa el valor de pH actualizado automáticamente cada 500 ms y luego vuelve a la App MEEP para registrarlo.',
          ]}
        />
      </Section>

      <Section
        icon={<ListChecks className="h-5 w-5" />}
        title="Cómo seleccionar alimento y guardar el registro"
      >
        <StepList
          items={[
            'Pulsa “Comenzar medición” en la pantalla principal y selecciona Leche, Yogur o Queso.',
            `Abre el enlace a ${espConfig.url} e introduce la sonda limpia en la muestra del alimento.`,
            'Ingresa o pega el valor de pH que muestra la pantalla del ESP32 y pulsa “Guardar registro en App y Sitio Web”.',
            'Si estabas conectado al Wi-Fi del ESP32 (sin internet), la medición queda guardada en tu dispositivo y se subirá al Sitio Web automáticamente apenas recuperes conexión a internet.',
          ]}
        />
      </Section>

      <Section
        icon={<Sparkles className="h-5 w-5" />}
        title="Cómo limpiar y cuidar la sonda"
      >
        <StepList
          items={[
            'Enjuaga la sonda con agua limpia inmediatamente después de cada medición.',
            'Sécala suavemente con un paño limpio o papel absorbente sin frotar el bulbo.',
            'No la raspes ni la golpees con cubiertos u objetos duros.',
            'Coloca la tapa protectora y guarda el equipo en un lugar seco.',
          ]}
        />
      </Section>

      <Section
        icon={<CheckCircle2 className="h-5 w-5" />}
        title="Qué significa cada resultado"
      >
        <div className="space-y-3 text-sm">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#2E7D32] mt-0.5" />
            <p>
              <strong className="text-[#2E7D32]">
                Dentro del rango esperado.
              </strong>{' '}
              La lectura coincide con los parámetros de referencia para ese
              producto lácteo (LED verde).
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#C62828] mt-0.5" />
            <p>
              <strong className="text-[#C62828]">
                Fuera del rango esperado.
              </strong>{' '}
              Indica posible acidez o contaminación (LED rojo). Revisa cadena de
              frío, fecha de vencimiento y protocolos de descarte.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <HelpCircle className="h-5 w-5 shrink-0 text-[#55656D] mt-0.5" />
            <p>
              <strong>No interpretable.</strong> La lectura llegó incompleta o
              fuera de escala (0 a 14). Limpia la sonda y repite la medición.
            </p>
          </div>
        </div>
      </Section>

      <Section
        icon={<PlugZap className="h-5 w-5" />}
        title="Qué hacer si no abre http://192.168.4.1/"
      >
        <StepList
          items={[
            `Verifica que tu teléfono esté conectado a la red Wi-Fi "${espConfig.ssid}" y no a otra red.`,
            'Si aparece el aviso “Esta red Wi-Fi no tiene internet”, elige “Mantener conexión” para poder abrir la dirección local 192.168.4.1.',
            'En algunos teléfonos Android, desactivar temporalmente los datos móviles ayuda a que el navegador cargue http://192.168.4.1/ sin errores.',
            'Asegúrate de usar http:// (no https://) al abrir la IP del ESP32.',
          ]}
        />
      </Section>

      <Section
        icon={<Info className="h-5 w-5" />}
        title="Alcance y seguridad alimentaria"
      >
        <p className="text-sm text-[#263238]">
          El pH detecta variaciones asociadas al deterioro en productos lácteos,
          pero <strong>no reemplaza</strong> los controles de higiene,
          refrigeración ni análisis microbiológicos cuando corresponda.
        </p>
      </Section>

      <Section
        icon={<Cpu className="h-5 w-5" />}
        title="Configuración del enlace ESP32"
      >
        <form onSubmit={handleSaveEsp} className="space-y-3 text-sm">
          <p className="text-xs text-[#55656D]">
            Ajusta estos valores solo si modificaste la IP, el nombre Wi-Fi o la
            contraseña en el código del ESP32.
          </p>
          <div>
            <label
              htmlFor="esp-url"
              className="block text-xs font-bold text-[#17324D] mb-1"
            >
              URL / Dirección IP del ESP32
            </label>
            <input
              id="esp-url"
              type="url"
              value={espConfig.url}
              onChange={(e) => setEspConfig({...espConfig, url: e.target.value})}
              className="w-full rounded-xl border border-[#E1E3DA] bg-[#F7F7F2] px-3 py-2 text-sm font-mono"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="esp-ssid"
                className="block text-xs font-bold text-[#17324D] mb-1"
              >
                Nombre de red Wi-Fi (SSID)
              </label>
              <input
                id="esp-ssid"
                type="text"
                value={espConfig.ssid}
                onChange={(e) =>
                  setEspConfig({...espConfig, ssid: e.target.value})
                }
                className="w-full rounded-xl border border-[#E1E3DA] bg-[#F7F7F2] px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label
                htmlFor="esp-pass"
                className="block text-xs font-bold text-[#17324D] mb-1"
              >
                Contraseña Wi-Fi
              </label>
              <input
                id="esp-pass"
                type="text"
                value={espConfig.password}
                onChange={(e) =>
                  setEspConfig({...espConfig, password: e.target.value})
                }
                className="w-full rounded-xl border border-[#E1E3DA] bg-[#F7F7F2] px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              className="rounded-xl bg-[#2A9D8F] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#23867a] min-h-[40px]"
            >
              Guardar configuración
            </button>
            <button
              type="button"
              onClick={handleResetEsp}
              className="rounded-xl border border-[#E1E3DA] bg-white px-4 py-2 text-xs font-bold text-[#55656D] hover:text-[#17324D] min-h-[40px]"
            >
              Restaurar predeterminados
            </button>
          </div>
          {savedNotice && (
            <p className="text-xs font-bold text-[#2E7D32]">
              Configuración ESP32 actualizada.
            </p>
          )}
        </form>
      </Section>
    </div>
  );
};
