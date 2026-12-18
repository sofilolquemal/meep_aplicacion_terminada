import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  CloudUpload,
  Copy,
  ExternalLink,
  HelpCircle,
  Info,
  Loader2,
  RefreshCw,
  User,
  Wifi,
} from 'lucide-react';
import {fetchEsp32Datos, parseEsp32Text} from '../lib/esp32';
import {
  ESTADO_CORTO,
  ESTADO_TITULO,
  NOTA_PH,
  SUBESTADO_LABEL,
  formatFechaHora,
  formatPh,
  formatRango,
  interpretarPh,
} from '../lib/meepCore';
import type {
  Esp32Config,
  FoodDefinition,
  FoodKey,
  MeasurementRecord,
} from '../types/meep';
import {FoodIcon, ProbeIcon} from './MeepIcons';

export type MeasureViewStep = 'home' | 'food' | 'measure' | 'result';

interface MeasureFlowProps {
  step: MeasureViewStep;
  onChangeStep: (step: MeasureViewStep) => void;
  esp32Config: Esp32Config;
  alimentos: FoodDefinition[];
  selectedFood: FoodKey | null;
  onSelectFood: (clave: FoodKey) => void;
  manipulador: string;
  onChangeManipulador: (value: string) => void;
  onCommitMeasurement: (data: {
    ph: number | null;
    temperatura: number | null;
    origen: 'bluetooth' | 'demo';
    dispositivo_codigo: string | null;
  }) => Promise<void>;
  lastResult: MeasurementRecord | null;
  saving: boolean;
  savedToCloud: boolean;
  saveError: string;
  onRetrySave: () => Promise<void>;
  onGoHistory: () => void;
  onGoHelp: () => void;
}

export const MeasureFlow: React.FC<MeasureFlowProps> = ({
  step,
  onChangeStep,
  esp32Config,
  alimentos,
  selectedFood,
  onSelectFood,
  manipulador,
  onChangeManipulador,
  onCommitMeasurement,
  lastResult,
  saving,
  savedToCloud,
  saveError,
  onRetrySave,
  onGoHistory,
  onGoHelp,
}) => {
  const [phInput, setPhInput] = useState('');
  const [tempInput, setTempInput] = useState('');
  const [formError, setFormError] = useState('');
  const [fetchingEsp, setFetchingEsp] = useState(false);
  const [espNotice, setEspNotice] = useState<{
    type: 'ok' | 'info';
    text: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<'url' | 'pass' | null>(null);

  const activeFood =
    alimentos.find((a) => a.clave === selectedFood) || alimentos[0] || null;

  const parsedPreview = useMemo(() => {
    if (!phInput.trim() || !selectedFood) return null;
    const parsed = parseEsp32Text(phInput);
    if (parsed.ph === null) return null;
    return {
      ph: parsed.ph,
      ...interpretarPh(selectedFood, parsed.ph, alimentos),
    };
  }, [phInput, selectedFood, alimentos]);

  const handleCopy = async (text: string, field: 'url' | 'pass') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handlePhInputChange = (value: string) => {
    setFormError('');
    // Si el usuario pegó una línea completa del ESP32 (ej. "PH:6.72 T:4.5"), extrae pH y temp
    if (value.length > 6 && /[a-zA-Z{}=:]/.test(value)) {
      const parsed = parseEsp32Text(value);
      if (parsed.ph !== null) {
        setPhInput(parsed.ph.toString());
        if (parsed.temperatura !== null && !tempInput.trim()) {
          setTempInput(parsed.temperatura.toString());
        }
        return;
      }
    }
    setPhInput(value);
  };

  const handleFetchEsp32 = async () => {
    setFetchingEsp(true);
    setEspNotice(null);
    setFormError('');
    try {
      const reading = await fetchEsp32Datos(esp32Config.url);
      if (reading.ph !== null) {
        setPhInput(reading.ph.toString());
      }
      if (reading.temperatura !== null) {
        setTempInput(reading.temperatura.toString());
      }
      setEspNotice({
        type: 'ok',
        text: `Lectura recibida desde el ESP32: ${reading.rawText}`,
      });
    } catch (err) {
      setEspNotice({
        type: 'info',
        text:
          err instanceof Error
            ? err.message
            : 'Abre el enlace directo al ESP32 para ver la medición y registrarla abajo.',
      });
    } finally {
      setFetchingEsp(false);
    }
  };

  const handleSaveMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const parsed = parseEsp32Text(phInput);
    if (parsed.ph === null) {
      setFormError(
        'Ingresa o pega un valor de pH válido entre 0 y 14 (ej. 6.72).',
      );
      return;
    }

    let tempNum: number | null = parsed.temperatura;
    if (tempInput.trim()) {
      const parsedT = Number(tempInput.replace(',', '.'));
      if (!Number.isFinite(parsedT) || parsedT < -20 || parsedT > 100) {
        setFormError('Ingresa una temperatura válida en °C.');
        return;
      }
      tempNum = Number(parsedT.toFixed(1));
    }

    const hostLabel = esp32Config.url
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '');

    await onCommitMeasurement({
      ph: parsed.ph,
      temperatura: tempNum,
      origen: 'bluetooth',
      dispositivo_codigo: `${esp32Config.ssid} (${hostLabel})`,
    });

    setPhInput('');
    setTempInput('');
    setEspNotice(null);
    onChangeStep('result');
  };

  if (step === 'home') {
    const cleanHost = esp32Config.url
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '');

    return (
      <div className="space-y-4">
        <div className="space-y-1.5 pt-1">
          <div className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#2A9D8F]">
            Control preventivo · Lácteos
          </div>
          <h1 className="font-display text-2xl sm:text-[26px] font-bold text-[#17324D] leading-tight">
            Conoce el pH de tus alimentos
          </h1>
          <p className="text-[15px] text-[#55656D]">
            Mide la muestra en el portal de tu dispositivo ESP32 ({cleanHost}) y
            guarda el registro en la App y el Sitio Web.
          </p>
        </div>

        <section className="rounded-3xl border border-[#E1E3DA] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#17324D]">
              Medidor ESP32 Wi-Fi
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0F1EF] px-3 py-1.5 text-xs font-extrabold text-[#17324D]">
              <Wifi className="h-3.5 w-3.5 text-[#2A9D8F]" />
              <span>{esp32Config.ssid}</span>
            </span>
          </div>

          <div className="rounded-2xl bg-[#F7F7F2] border border-[#E1E3DA] p-3.5 text-sm text-[#263238] space-y-2">
            <p className="font-bold text-[#17324D]">
              Pasos para medir con tu ESP32:
            </p>
            <ol className="space-y-1.5 text-xs text-[#55656D]">
              <li>
                1. Enciende el dispositivo MEEP (ESP32 + Arduino Nano).
              </li>
              <li>
                2. Conéctate a la red Wi-Fi{' '}
                <strong className="text-[#17324D]">{esp32Config.ssid}</strong>{' '}
                (clave:{' '}
                <strong className="text-[#17324D]">{esp32Config.password}</strong>
                ).
              </li>
              <li>
                3. Abre el enlace{' '}
                <strong className="text-[#17324D]">{esp32Config.url}</strong>{' '}
                para ver el valor en vivo, y vuelve aquí para guardarlo en tu
                establecimiento.
              </li>
            </ol>
          </div>

          <div className="space-y-2">
            <a
              href={esp32Config.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2A9D8F] px-5 py-3.5 text-base font-extrabold text-white transition-colors hover:bg-[#23867a] min-h-[54px]"
            >
              <Wifi className="h-5 w-5 shrink-0" />
              <span>Abrir medidor ESP32 ({cleanHost})</span>
              <ExternalLink className="h-4 w-4 shrink-0" />
            </a>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleCopy(esp32Config.url, 'url')}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E1E3DA] bg-white px-3 py-2.5 text-xs font-bold text-[#55656D] hover:text-[#17324D] hover:border-[#17324D] min-h-[42px]"
              >
                {copiedField === 'url' ? (
                  <Check className="h-3.5 w-3.5 text-[#2E7D32]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  {copiedField === 'url' ? 'Enlace copiado' : 'Copiar IP'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy(esp32Config.password, 'pass')}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E1E3DA] bg-white px-3 py-2.5 text-xs font-bold text-[#55656D] hover:text-[#17324D] hover:border-[#17324D] min-h-[42px]"
              >
                {copiedField === 'pass' ? (
                  <Check className="h-3.5 w-3.5 text-[#2E7D32]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  {copiedField === 'pass' ? 'Clave copiada' : 'Copiar clave Wi-Fi'}
                </span>
              </button>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-[#E1E3DA] bg-white p-4 space-y-2">
          <label
            htmlFor="manipulador-input"
            className="flex items-center gap-2 text-sm font-bold text-[#17324D]"
          >
            <User className="h-4 w-4 text-[#2A9D8F]" />
            <span>Manipulador o turno (opcional)</span>
          </label>
          <input
            id="manipulador-input"
            type="text"
            value={manipulador}
            onChange={(e) => onChangeManipulador(e.target.value)}
            placeholder="Ej. María · Turno almuerzo"
            className="w-full rounded-xl border border-[#E1E3DA] bg-[#F7F7F2] px-3.5 py-2.5 text-sm text-[#263238] focus:border-[#2A9D8F] focus:outline-none min-h-[44px]"
          />
          <p className="text-xs text-[#55656D]">
            Se guardará junto con tus mediciones para identificar quién realizó
            el control dentro del establecimiento.
          </p>
        </section>

        <button
          type="button"
          onClick={() => onChangeStep('food')}
          className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#17324D] px-5 py-4 text-base font-extrabold text-white transition-colors hover:bg-[#10253a] min-h-[56px]"
        >
          <ProbeIcon size={22} />
          <span>Comenzar medición</span>
        </button>

        <div className="flex items-start gap-2.5 rounded-2xl border border-[#E1E3DA] bg-white p-3.5 text-xs text-[#55656D]">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>
            MEEP mide el pH para apoyar el control preventivo de alimentos
            lácteos.{' '}
            <button
              type="button"
              onClick={onGoHelp}
              className="font-extrabold text-[#2A9D8F] underline"
            >
              Ver guía de uso
            </button>
          </p>
        </div>
      </div>
    );
  }

  if (step === 'food') {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#17324D]">
            ¿Qué alimento vas a medir?
          </h2>
          <p className="text-sm text-[#55656D]">
            Toca una tarjeta para seleccionar el producto lácteo.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {alimentos.map((a) => {
            const selected = selectedFood === a.clave;
            const rango = formatRango(a.ph_min, a.ph_max);
            return (
              <button
                key={a.clave}
                type="button"
                aria-pressed={selected}
                onClick={() => onSelectFood(a.clave)}
                className={`relative flex min-h-[144px] flex-col items-center justify-center gap-2 rounded-3xl border-2 px-3 py-4 text-center transition-colors ${
                  selected
                    ? 'border-[#2A9D8F] bg-[#E0F1EF]'
                    : 'border-[#E1E3DA] bg-white hover:border-[#2A9D8F]/60'
                }`}
              >
                {selected && (
                  <span className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#2A9D8F] text-white">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                )}
                <span
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
                    selected
                      ? 'bg-white text-[#2A9D8F]'
                      : 'bg-[#F7F7F2] text-[#17324D]'
                  }`}
                >
                  <FoodIcon clave={a.icono} size={30} />
                </span>
                <span className="font-display text-base font-semibold text-[#17324D]">
                  {a.nombre}
                </span>
                <span className="text-xs font-bold text-[#55656D] tabular-nums">
                  {rango ? `pH ${rango}` : 'Sin rango'}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!selectedFood}
          onClick={() => {
            setFormError('');
            setEspNotice(null);
            onChangeStep('measure');
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#17324D] px-5 py-4 text-base font-extrabold text-white transition-colors hover:bg-[#10253a] disabled:opacity-45 disabled:cursor-not-allowed min-h-[56px]"
        >
          <span>Continuar</span>
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    );
  }

  if (step === 'measure' && activeFood) {
    const rango = formatRango(activeFood.ph_min, activeFood.ph_max);

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3.5 rounded-3xl border border-[#E1E3DA] bg-white p-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F7F7F2] text-[#17324D]">
            <FoodIcon clave={activeFood.icono} size={28} />
          </span>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-[#55656D]">
              Alimento seleccionado {rango ? `· Rango pH ${rango}` : ''}
            </div>
            <div className="font-display text-lg font-bold text-[#17324D] truncate">
              {activeFood.nombre}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChangeStep('food')}
            className="text-sm font-extrabold text-[#2A9D8F] underline px-2 py-2 min-h-[44px]"
          >
            Cambiar
          </button>
        </div>

        {/* Paso 1: Enlace directo al portal de la ESP32 */}
        <section className="rounded-3xl border border-[#E1E3DA] bg-white px-5 py-5 space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#17324D] text-white">
              <ProbeIcon size={22} />
            </span>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#2A9D8F]">
                Paso 1 · Medir en ESP32
              </div>
              <h2 className="font-display text-base font-bold text-[#17324D]">
                Abre la pantalla en vivo del medidor
              </h2>
            </div>
          </div>

          <p className="text-sm text-[#55656D]">
            Introduce la sonda limpia en la muestra de{' '}
            <strong className="text-[#17324D]">
              {activeFood.nombre.toLowerCase()}
            </strong>
            , conéctate al Wi-Fi{' '}
            <strong className="text-[#17324D]">{esp32Config.ssid}</strong> y
            abre el enlace para ver el valor en tiempo real:
          </p>

          <a
            href={esp32Config.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2A9D8F] px-5 py-4 text-base font-extrabold text-white transition-colors hover:bg-[#23867a] min-h-[56px]"
          >
            <Wifi className="h-5 w-5 shrink-0" />
            <span>Ir a medir en {esp32Config.url}</span>
            <ExternalLink className="h-4 w-4 shrink-0" />
          </a>

          <button
            type="button"
            disabled={fetchingEsp}
            onClick={handleFetchEsp32}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E1E3DA] bg-[#F7F7F2] px-4 py-2.5 text-xs font-bold text-[#17324D] hover:bg-[#E0F1EF] disabled:opacity-50 min-h-[42px]"
          >
            {fetchingEsp ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>
              {fetchingEsp
                ? 'Consultando /datos en ESP32…'
                : 'Intentar capturar lectura desde /datos'}
            </span>
          </button>

          {espNotice && (
            <div
              className={`rounded-2xl border p-3 text-xs flex items-start gap-2 ${
                espNotice.type === 'ok'
                  ? 'border-[#BBD8BF] bg-[#E5F0E6] text-[#17324D]'
                  : 'border-[#E1E3DA] bg-[#F7F7F2] text-[#55656D]'
              }`}
            >
              {espNotice.type === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2E7D32] mt-0.5" />
              ) : (
                <Info className="h-4 w-4 shrink-0 text-[#2A9D8F] mt-0.5" />
              )}
              <span>{espNotice.text}</span>
            </div>
          )}
        </section>

        {/* Paso 2: Registrar el resultado en la App y Portal Web */}
        <section className="rounded-3xl border border-[#E1E3DA] bg-white px-5 py-5 space-y-3.5">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#2A9D8F]">
              Paso 2 · Registrar lectura
            </div>
            <h2 className="font-display text-base font-bold text-[#17324D]">
              Guardar medición en App y Sitio Web
            </h2>
            <p className="text-xs text-[#55656D] mt-0.5">
              Ingresa o pega el valor mostrado en{' '}
              <span className="font-semibold text-[#17324D]">
                {esp32Config.url}
              </span>{' '}
              para interpretarlo y registrarlo en el establecimiento.
            </p>
          </div>

          <form onSubmit={handleSaveMeasurement} className="space-y-3">
            {formError && (
              <div className="rounded-xl border border-[#C62828]/35 bg-[#FAE8E8] px-3 py-2.5 text-xs font-bold text-[#C62828]">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="esp32-ph"
                  className="block text-xs font-bold text-[#17324D] mb-1"
                >
                  Valor pH medido (0–14)
                </label>
                <input
                  id="esp32-ph"
                  type="text"
                  inputMode="decimal"
                  required
                  value={phInput}
                  onChange={(e) => handlePhInputChange(e.target.value)}
                  placeholder="Ej. 6.72"
                  className="w-full rounded-xl border border-[#E1E3DA] bg-[#F7F7F2] px-3.5 py-2.5 text-base font-bold tabular-nums text-[#17324D] focus:border-[#2A9D8F] focus:outline-none min-h-[48px]"
                />
              </div>

              <div>
                <label
                  htmlFor="esp32-temp"
                  className="block text-xs font-bold text-[#17324D] mb-1"
                >
                  Temperatura °C (opcional)
                </label>
                <input
                  id="esp32-temp"
                  type="text"
                  inputMode="decimal"
                  value={tempInput}
                  onChange={(e) => setTempInput(e.target.value)}
                  placeholder="Ej. 4.5"
                  className="w-full rounded-xl border border-[#E1E3DA] bg-[#F7F7F2] px-3.5 py-2.5 text-base font-bold tabular-nums text-[#17324D] focus:border-[#2A9D8F] focus:outline-none min-h-[48px]"
                />
              </div>
            </div>

            {parsedPreview && (
              <div
                className={`rounded-2xl border px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 ${
                  parsedPreview.estado === 'in'
                    ? 'border-[#BBD8BF] bg-[#E5F0E6] text-[#2E7D32]'
                    : parsedPreview.estado === 'out'
                      ? 'border-[#E3A8A8] bg-[#FAE8E8] text-[#C62828]'
                      : 'border-[#E1E3DA] bg-[#F7F7F2] text-[#55656D]'
                }`}
              >
                <span className="font-extrabold">
                  Vista previa: {ESTADO_TITULO[parsedPreview.estado]}
                </span>
                <span className="font-display text-sm font-bold tabular-nums">
                  {formatPh(parsedPreview.ph)} pH
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#17324D] py-3.5 px-5 text-base font-extrabold text-white hover:bg-[#10253a] disabled:opacity-50 min-h-[54px]"
            >
              {saving ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-5 w-5" />
              )}
              <span>
                {saving
                  ? 'Guardando registro…'
                  : 'Guardar registro en App y Sitio Web'}
              </span>
            </button>
          </form>
        </section>
      </div>
    );
  }

  if (step === 'result' && lastResult) {
    const food =
      alimentos.find((a) => a.clave === lastResult.alimento_clave) || activeFood;
    const rango = food ? formatRango(food.ph_min, food.ph_max) : null;
    const heroClass =
      lastResult.estado === 'in'
        ? 'bg-[#2E7D32] text-white'
        : lastResult.estado === 'out'
          ? 'bg-[#C62828] text-white'
          : 'bg-[#E9ECEE] text-[#263238] border border-[#E1E3DA]';
    const iconColor =
      lastResult.estado === 'in'
        ? 'text-[#2E7D32]'
        : lastResult.estado === 'out'
          ? 'text-[#C62828]'
          : 'text-[#17324D]';

    return (
      <div className="space-y-4">
        <section
          aria-live="polite"
          className={`rounded-3xl px-5 py-6 text-center flex flex-col items-center gap-1.5 ${heroClass}`}
        >
          <span
            className={`flex h-16 w-16 items-center justify-center rounded-full bg-white ${iconColor}`}
          >
            {lastResult.estado === 'in' ? (
              <CheckCircle2 className="h-9 w-9" />
            ) : lastResult.estado === 'out' ? (
              <AlertTriangle className="h-9 w-9" />
            ) : (
              <HelpCircle className="h-9 w-9" />
            )}
          </span>
          <span className="font-display text-lg font-semibold mt-1">
            {ESTADO_TITULO[lastResult.estado]}
          </span>
          <span className="font-display text-6xl font-bold tabular-nums leading-none my-1">
            {formatPh(lastResult.ph)}
            <small className="text-xl font-semibold ml-1.5 opacity-85">pH</small>
          </span>
          <span className="font-extrabold text-base">
            {food?.nombre || lastResult.alimento_clave}
          </span>
          {lastResult.motivo && (
            <p className="text-sm max-w-[34ch] opacity-95 mt-1">
              {lastResult.motivo}
            </p>
          )}
        </section>

        <div className="rounded-3xl border border-[#E1E3DA] bg-white px-5 py-2 divide-y divide-[#E1E3DA] text-sm">
          <div className="flex justify-between gap-4 py-3">
            <span className="font-semibold text-[#55656D]">Alimento</span>
            <span className="font-extrabold text-right">
              {food?.nombre || lastResult.alimento_clave}
            </span>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <span className="font-semibold text-[#55656D]">
              Rango de referencia
            </span>
            <span className="font-extrabold text-right tabular-nums">
              {rango || 'No definido'}
            </span>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <span className="font-semibold text-[#55656D]">Interpretación</span>
            <span className="font-extrabold text-right">
              {SUBESTADO_LABEL[lastResult.subestado] ||
                ESTADO_CORTO[lastResult.estado]}
            </span>
          </div>
          {lastResult.temperatura !== null && (
            <div className="flex justify-between gap-4 py-3">
              <span className="font-semibold text-[#55656D]">Temperatura</span>
              <span className="font-extrabold text-right tabular-nums">
                {lastResult.temperatura.toFixed(1).replace('.', ',')} °C
              </span>
            </div>
          )}
          {lastResult.manipulador && (
            <div className="flex justify-between gap-4 py-3">
              <span className="font-semibold text-[#55656D]">
                Manipulador / Turno
              </span>
              <span className="font-extrabold text-right">
                {lastResult.manipulador}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-4 py-3">
            <span className="font-semibold text-[#55656D]">Origen</span>
            <span className="font-extrabold text-right">
              {lastResult.dispositivo_codigo || 'ESP32 Wi-Fi (192.168.4.1)'}
            </span>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <span className="font-semibold text-[#55656D]">Fecha y hora</span>
            <span className="font-extrabold text-right tabular-nums">
              {formatFechaHora(lastResult.medido_at)}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-2xl border border-[#E1E3DA] bg-white p-3.5 text-xs text-[#55656D]">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <p>{NOTA_PH}</p>
        </div>

        {saveError && (
          <div className="rounded-2xl border border-[#F4A261] bg-[#FDEEDF] p-4 text-xs text-[#263238] space-y-2.5">
            <p className="font-bold text-[#17324D]">{saveError}</p>
            <p className="text-[#55656D]">
              Si sigues conectado al Wi-Fi del ESP32 ({esp32Config.ssid}),
              cámbiate a una red con internet y pulsa el botón para subirlo al
              Sitio Web.
            </p>
            <button
              type="button"
              onClick={onRetrySave}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#17324D] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#10253a] disabled:opacity-50"
            >
              <CloudUpload className="h-4 w-4" />
              <span>
                {saving
                  ? 'Sincronizando…'
                  : 'Sincronizar ahora con el Sitio Web'}
              </span>
            </button>
          </div>
        )}

        <div className="space-y-2.5">
          <div className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2A9D8F]/15 px-4 py-3 text-sm font-extrabold text-[#17324D] min-h-[48px]">
            <CheckCircle2 className="h-5 w-5 text-[#2E7D32]" />
            <span>
              {saving
                ? 'Guardando en historial…'
                : savedToCloud
                  ? 'Registro guardado en la App y Sitio Web'
                  : 'Registro guardado en este dispositivo'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onChangeStep('measure')}
            className="w-full rounded-2xl border-2 border-[#17324D] bg-white py-3.5 text-base font-extrabold text-[#17324D] hover:bg-[#E0F1EF] min-h-[52px]"
          >
            Nueva medición
          </button>

          <button
            type="button"
            onClick={onGoHistory}
            className="w-full py-2.5 text-center text-sm font-extrabold text-[#2A9D8F] underline min-h-[44px]"
          >
            Ver historial del establecimiento
          </button>
        </div>
      </div>
    );
  }

  return null;
};
