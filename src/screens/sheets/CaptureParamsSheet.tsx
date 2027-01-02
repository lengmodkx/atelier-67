import { useRef } from 'react';
import { Sheet } from '../../components/Sheet';
import { haptic } from '../../native/bridge';
import {
  formatExposureTime,
  type CaptureAspect,
  type CaptureCapabilities,
  type CaptureFillLight,
  type CaptureGrid,
  type CaptureParams,
  type CaptureRange,
  type CaptureReadback,
  type CaptureStillQuality,
  type CaptureTimer,
  type HapticStrength,
} from '../../camera/params';

interface CaptureParamsSheetProps {
  params: CaptureParams;
  capabilities: CaptureCapabilities | null;
  readback: CaptureReadback;
  notice?: string | null;
  onChange: (next: CaptureParams) => void;
  onReset: () => void;
  onClose: () => void;
}

const ASPECT_OPTIONS: { value: CaptureAspect; label: string }[] = [
  { value: '4:3', label: '4:3' },
  { value: '1:1', label: '1:1' },
  { value: '4:5', label: '4:5' },
  { value: '16:9', label: '16:9' },
  { value: '65:24', label: '宽幅 65:24' },
];
const TIMER_OPTIONS: { value: CaptureTimer; label: string }[] = [
  { value: 0, label: '关闭' },
  { value: 3, label: '3s' },
  { value: 5, label: '5s' },
  { value: 10, label: '10s' },
];
const GRID_OPTIONS: { value: CaptureGrid; label: string }[] = [
  { value: 'off', label: '关闭' },
  { value: 'thirds', label: '三分线' },
  { value: 'golden', label: '黄金螺旋' },
];
const QUALITY_OPTIONS: { value: CaptureStillQuality; label: string }[] = [
  { value: 'high', label: '高画质' },
  { value: 'standard', label: '标准' },
];
const HAPTIC_OPTIONS: { value: HapticStrength; label: string }[] = [
  { value: 'light', label: '轻' },
  { value: 'medium', label: '中' },
  { value: 'heavy', label: '重' },
];

function formatSigned(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return `${rounded > 0 ? '+' : ''}${rounded}`;
}

function hasMode(modes: string[], required: string): boolean {
  return modes.length === 0 || modes.includes(required);
}

function sliderStep(range: CaptureRange): number {
  if (typeof range.step === 'number' && Number.isFinite(range.step) && range.step > 0) return range.step;
  const span = range.max - range.min;
  if (span <= 0) return 1;
  return Math.max(span / 100, 0.001);
}

function clampToRange(value: number, range: CaptureRange): number {
  return Math.min(range.max, Math.max(range.min, value));
}

function ManualSlider({
  id,
  label,
  value,
  range,
  step,
  valueText,
  readbackText,
  autoActive,
  onChange,
  onAuto,
}: {
  id: string;
  label: string;
  value: number | null;
  range: CaptureRange;
  step: number;
  valueText: string;
  readbackText: string;
  autoActive: boolean;
  onChange: (value: number) => void;
  onAuto: () => void;
}) {
  const fallback = value !== null ? clampToRange(value, range) : clampToRange((range.min + range.max) / 2, range);
  return (
    <div className="cap-param-control" data-param={id}>
      <div className="cap-param-control-head">
        <span className="cap-param-label">{label}</span>
        <span className="cap-param-value mono">{valueText}</span>
        <button
          type="button"
          className={`cap-param-auto ${autoActive ? 'is-active' : ''}`}
          onClick={onAuto}
          aria-label={`${label}设为自动`}
          aria-pressed={autoActive}
        >
          自动
        </button>
      </div>
      <input
        className="cap-param-slider"
        type="range"
        min={range.min}
        max={range.max}
        step={step}
        value={fallback}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={`${label}调节`}
      />
      <div className="cap-param-readback mono">实际读数：{readbackText}</div>
    </div>
  );
}

export function CaptureParamsSheet({
  params,
  capabilities,
  readback,
  notice,
  onChange,
  onReset,
  onClose,
}: CaptureParamsSheetProps) {
  const caps = capabilities;

  const evSupported = Boolean(
    caps && caps.exposureCompensation && hasMode(caps.exposureMode, 'continuous'),
  );
  const isoSupported = Boolean(caps && caps.iso && hasMode(caps.exposureMode, 'manual'));
  const shutterSupported = Boolean(
    caps && caps.exposureTime && hasMode(caps.exposureMode, 'manual'),
  );
  const exposureSupported = evSupported || isoSupported || shutterSupported;
  const wbSupported = Boolean(
    caps && caps.colorTemperature && hasMode(caps.whiteBalanceMode, 'manual'),
  );
  const focusSupported = Boolean(caps && caps.focusDistance && hasMode(caps.focusMode, 'manual'));
  const flickerSupported = Boolean(
    caps && (caps.torch || caps.fillLightMode.some((m) => m === 'auto' || m === 'flash')),
  );

  const latestParamsRef = useRef(params);
  latestParamsRef.current = params;

  const setParam = (patch: Partial<CaptureParams>) => {
    void haptic('light');
    const next = { ...latestParamsRef.current, ...patch };
    latestParamsRef.current = next;
    onChange(next);
  };

  const changeEv = (value: number) => {
    setParam({ exposureCompensation: value, iso: null, exposureTime: null });
  };

  const changeIso = (value: number) => {
    setParam({ iso: value, exposureCompensation: null });
  };

  const changeShutter = (value: number) => {
    setParam({ exposureTime: value, exposureCompensation: null });
  };

  const exposureModeText = readback.exposureMode ?? '未报告';
  const wbModeText = readback.whiteBalanceMode ?? '未报告';
  const focusModeText = readback.focusMode ?? '未报告';

  const isoCompanionActive =
    params.iso !== null && params.exposureTime === null && shutterSupported;
  const shutterCompanionActive =
    params.exposureTime !== null && params.iso === null && isoSupported;

  const exportReadback = (value: number | null) =>
    value !== null ? `${formatSigned(value)} EV` : '未报告';
  const isoReadback = (value: number | null) =>
    value !== null ? String(Math.round(value)) : '未报告';
  const shutterReadback = (value: number | null) =>
    value !== null ? formatExposureTime(value) : '未报告';
  const wbReadback = (value: number | null) =>
    value !== null ? `${Math.round(value)}K` : '未报告';
  const focusReadback = (value: number | null) =>
    value !== null ? String(Math.round(value * 100) / 100) : '未报告';

  const fillOptions: CaptureFillLight[] = [
    'off',
    ...(caps?.fillLightMode.filter((m): m is 'auto' | 'flash' => m === 'auto' || m === 'flash') ?? []),
  ];

  return (
    <Sheet
      dark
      title="拍摄参数"
      subtitle="曝光 · 色彩 · 对焦 · 补光 · 拍摄"
      onClose={onClose}
      className="cap-params-sheet"
      footer={
        <button
          type="button"
          className="btn btn-cream-outline cap-param-reset"
          onClick={() => {
            void haptic('light');
            onReset();
          }}
        >
          恢复自动
        </button>
      }
    >
      <div className="cap-param-body">
        {notice ? (
          <p className="cap-param-notice" role="status">
            {notice}
          </p>
        ) : null}

        {!caps ? (
          <p className="cap-param-loading" role="status">
            正在读取当前设备的相机能力…
          </p>
        ) : null}

        <section className="cap-param-group" aria-label="曝光" data-group="exposure">
          <h3>曝光</h3>
          <div className="cap-param-modes mono">
            实际模式：{exposureModeText}
            {caps?.exposureCompensation ? ` · EV ${exportReadback(readback.exposureCompensation)}` : ''}
          </div>
          {exposureSupported ? (
            <>
              {evSupported && caps?.exposureCompensation ? (
                <ManualSlider
                  id="ev"
                  label="曝光补偿 EV"
                  value={params.exposureCompensation}
                  range={caps.exposureCompensation}
                  step={sliderStep(caps.exposureCompensation)}
                  valueText={
                    params.exposureCompensation !== null
                      ? `${formatSigned(params.exposureCompensation)} EV`
                      : '自动'
                  }
                  readbackText={exportReadback(readback.exposureCompensation)}
                  autoActive={params.exposureCompensation === null}
                  onChange={changeEv}
                  onAuto={() => setParam({ exposureCompensation: null })}
                />
              ) : null}
              {isoSupported && caps?.iso ? (
                <ManualSlider
                  id="iso"
                  label="ISO"
                  value={params.iso}
                  range={caps.iso}
                  step={sliderStep(caps.iso)}
                  valueText={params.iso !== null ? String(Math.round(params.iso)) : '自动'}
                  readbackText={isoReadback(readback.iso)}
                  autoActive={params.iso === null}
                  onChange={changeIso}
                  onAuto={() => setParam({ iso: null })}
                />
              ) : null}
              {shutterSupported && caps?.exposureTime ? (
                <ManualSlider
                  id="shutter"
                  label="快门"
                  value={params.exposureTime}
                  range={caps.exposureTime}
                  step={sliderStep(caps.exposureTime)}
                  valueText={formatExposureTime(params.exposureTime)}
                  readbackText={shutterReadback(readback.exposureTime)}
                  autoActive={params.exposureTime === null}
                  onChange={changeShutter}
                  onAuto={() => setParam({ exposureTime: null })}
                />
              ) : null}
              {isoCompanionActive ? (
                <p className="cap-param-companion">
                  手动 ISO：快门随当前读数 {shutterReadback(readback.exposureTime)} 作为伴随值
                </p>
              ) : null}
              {shutterCompanionActive ? (
                <p className="cap-param-companion">
                  手动快门：ISO 随当前读数 {isoReadback(readback.iso)} 作为伴随值
                </p>
              ) : null}
              {params.iso !== null || params.exposureTime !== null ? (
                <p className="cap-param-mode-hint">手动 ISO / 快门时使用手动曝光模式。</p>
              ) : null}
            </>
          ) : (
            <p className="cap-param-unsupported">当前设备不支持</p>
          )}
        </section>

        <section className="cap-param-group" aria-label="色彩" data-group="color">
          <h3>色彩</h3>
          <div className="cap-param-modes mono">实际模式：{wbModeText}</div>
          {wbSupported && caps?.colorTemperature ? (
            <ManualSlider
              id="wb"
              label="白平衡色温"
              value={params.colorTemperature}
              range={caps.colorTemperature}
              step={sliderStep(caps.colorTemperature)}
              valueText={params.colorTemperature !== null ? `${Math.round(params.colorTemperature)}K` : '自动'}
              readbackText={wbReadback(readback.colorTemperature)}
              autoActive={params.colorTemperature === null}
              onChange={(value) => setParam({ colorTemperature: value })}
              onAuto={() => setParam({ colorTemperature: null })}
            />
          ) : (
            <p className="cap-param-unsupported">当前设备不支持</p>
          )}
        </section>

        <section className="cap-param-group" aria-label="对焦" data-group="focus">
          <h3>对焦</h3>
          <div className="cap-param-modes mono">实际模式：{focusModeText}</div>
          {focusSupported && caps?.focusDistance ? (
            <ManualSlider
              id="focus"
              label="对焦距离"
              value={params.focusDistance}
              range={caps.focusDistance}
              step={sliderStep(caps.focusDistance)}
              valueText={
                params.focusDistance !== null
                  ? String(Math.round(params.focusDistance * 100) / 100)
                  : '自动'
              }
              readbackText={focusReadback(readback.focusDistance)}
              autoActive={params.focusDistance === null}
              onChange={(value) => setParam({ focusDistance: value })}
              onAuto={() => setParam({ focusDistance: null })}
            />
          ) : (
            <p className="cap-param-unsupported">当前设备不支持</p>
          )}
        </section>

        <section className="cap-param-group" aria-label="补光" data-group="fill">
          <h3>补光</h3>
          {caps?.torch ? (
            <div className="cap-param-toggle-row">
              <div>
                <b>手电筒</b>
                <span>常亮补光（track torch）</span>
              </div>
              <button
                type="button"
                className={`cap-param-toggle ${params.torch ? 'is-on' : ''}`}
                aria-label="手电筒"
                aria-pressed={params.torch}
                onClick={() => setParam({ torch: !params.torch })}
              >
                {params.torch ? '开' : '关'}
              </button>
            </div>
          ) : caps ? (
            <p className="cap-param-unsupported">手电筒：当前设备不支持</p>
          ) : null}

          {caps && caps.fillLightMode.some((m) => m === 'auto' || m === 'flash') ? (
            <div className="cap-param-segment-row">
              <span className="cap-param-label">拍照补光</span>
              <div className="cap-param-segment" role="group" aria-label="拍照补光">
                {fillOptions.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`cap-param-seg ${params.fillLightMode === mode ? 'is-active' : ''}`}
                    aria-pressed={params.fillLightMode === mode}
                    aria-label={`补光 ${mode}`}
                    onClick={() => setParam({ fillLightMode: mode })}
                  >
                    {mode === 'off' ? '关闭' : mode === 'auto' ? '自动' : '闪光'}
                  </button>
                ))}
              </div>
            </div>
          ) : caps ? (
            <p className="cap-param-unsupported">拍照补光：当前设备不支持</p>
          ) : null}
          <p className="cap-param-hint">
            拍照补光仅用于高画质拍照（ImageCapture.takePhoto），不会打开手电筒。
          </p>
          {!caps ? <p className="cap-param-unsupported">当前设备不支持</p> : null}
          {caps && !flickerSupported ? <p className="cap-param-unsupported">当前设备不支持</p> : null}
        </section>

        <section className="cap-param-group" aria-label="拍摄" data-group="capture">
          <h3>拍摄</h3>
          <div className="cap-param-segment-row">
            <span className="cap-param-label">画幅</span>
            <div className="cap-param-segment" role="group" aria-label="画幅">
              {ASPECT_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`cap-param-seg ${params.aspect === option.value ? 'is-active' : ''}`}
                  aria-pressed={params.aspect === option.value}
                  aria-label={`画幅 ${option.label}`}
                  onClick={() => setParam({ aspect: option.value })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="cap-param-segment-row">
            <span className="cap-param-label">定时</span>
            <div className="cap-param-segment" role="group" aria-label="定时">
              {TIMER_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`cap-param-seg ${params.timer === option.value ? 'is-active' : ''}`}
                  aria-pressed={params.timer === option.value}
                  aria-label={`定时 ${option.value === 0 ? '关闭' : `${option.value} 秒`}`}
                  onClick={() => setParam({ timer: option.value })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="cap-param-segment-row">
            <span className="cap-param-label">网格</span>
            <div className="cap-param-segment" role="group" aria-label="网格">
              {GRID_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`cap-param-seg ${params.grid === option.value ? 'is-active' : ''}`}
                  aria-pressed={params.grid === option.value}
                  aria-label={`网格 ${option.label}`}
                  onClick={() => setParam({ grid: option.value })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="cap-param-segment-row">
            <span className="cap-param-label">画质</span>
            <div className="cap-param-segment" role="group" aria-label="画质">
              {QUALITY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`cap-param-seg ${params.stillQuality === option.value ? 'is-active' : ''}`}
                  aria-pressed={params.stillQuality === option.value}
                  aria-label={`画质 ${option.label}`}
                  onClick={() => setParam({ stillQuality: option.value })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="cap-param-toggle-row">
            <div>
              <b>水平仪</b>
              <span>取景叠加屏幕水平参考，不写入成片</span>
            </div>
            <button
              type="button"
              className={`cap-param-toggle ${params.levelEnabled ? 'is-on' : ''}`}
              aria-label="水平仪"
              aria-pressed={params.levelEnabled}
              onClick={() => setParam({ levelEnabled: !params.levelEnabled })}
            >
              {params.levelEnabled ? '开' : '关'}
            </button>
          </div>
          <div className="cap-param-toggle-row">
            <div>
              <b>快门声音</b>
              <span>本机合成的短促机械快门声</span>
            </div>
            <button
              type="button"
              className={`cap-param-toggle ${params.shutterSound ? 'is-on' : ''}`}
              aria-label="快门声音"
              aria-pressed={params.shutterSound}
              onClick={() => setParam({ shutterSound: !params.shutterSound })}
            >
              {params.shutterSound ? '开' : '关'}
            </button>
          </div>
          <div className="cap-param-toggle-row">
            <div>
              <b>显影过渡</b>
              <span>成片结果出现时的暗房显影过渡</span>
            </div>
            <button
              type="button"
              className={`cap-param-toggle ${params.developReveal ? 'is-on' : ''}`}
              aria-label="显影过渡"
              aria-pressed={params.developReveal}
              onClick={() => setParam({ developReveal: !params.developReveal })}
            >
              {params.developReveal ? '开' : '关'}
            </button>
          </div>
          <div className="cap-param-segment-row">
            <span className="cap-param-label">快门触感</span>
            <div className="cap-param-segment" role="group" aria-label="快门触感">
              {HAPTIC_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`cap-param-seg ${params.hapticStrength === option.value ? 'is-active' : ''}`}
                  aria-pressed={params.hapticStrength === option.value}
                  aria-label={`快门触感 ${option.label}`}
                  onClick={() => setParam({ hapticStrength: option.value })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <p className="cap-param-hint">
            高画质优先调用手机系统高分辨率拍照；设备不支持或超时会自动回退到实时取景帧。画幅只在取景 / 成片上裁切，不改动实时预览分辨率。
          </p>
        </section>
      </div>
    </Sheet>
  );
}
