import QRCode from 'qrcode';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatDecimal } from '../../core';
import { t, type TranslationKey } from '../../i18n';
import {
  decodeSaveCode,
  encodeSaveCode,
  exportSaveJson,
  type DecodeSaveError,
} from '../../persistence';
import { useGameStore } from '../../store/useGameStore';
import {
  CameraIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  DownloadIcon,
  UploadIcon,
} from '../icons/GameIcons';

type TransferTab = 'export' | 'import';

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue?: string }>>;
}

interface BarcodeDetectorCtor {
  new (opts?: { formats?: string[] }): BarcodeDetectorLike;
}

const MAX_QR_CHARS = 2400;

export function SaveTransferModal() {
  const open = useGameStore((s) => s.saveTransferModalOpen);
  const game = useGameStore((s) => s.game);
  const setOpen = useGameStore((s) => s.setSaveTransferModalOpen);
  const importLoadedState = useGameStore((s) => s.importLoadedState);

  const [tab, setTab] = useState<TransferTab>('export');
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);

  const [pasteValue, setPasteValue] = useState('');
  const [importError, setImportError] = useState<DecodeSaveError | null>(null);
  const [previewResult, setPreviewResult] = useState<ReturnType<typeof decodeSaveCode> | null>(
    null,
  );
  const [scanning, setScanning] = useState(false);
  const [scanUnsupported, setScanUnsupported] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const [exportedCode, setExportedCode] = useState('');

  const refreshExportCode = useCallback(() => {
    setExportedCode(encodeSaveCode(useGameStore.getState().game, Date.now()));
  }, []);

  useEffect(() => {
    if (open && tab === 'export') {
      refreshExportCode();
    }
  }, [open, tab, refreshExportCode]);

  const stopScanner = () => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    if (!open) {
      stopScanner();
      setPreviewResult(null);
      setImportError(null);
      setCopied(false);
      return undefined;
    }

    if (tab !== 'export' || !exportedCode) {
      return undefined;
    }

    if (exportedCode.length > MAX_QR_CHARS) {
      setQrDataUrl(null);
      setQrError(true);
      return undefined;
    }

    let cancelled = false;
    setQrError(false);
    QRCode.toDataURL(exportedCode, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 240,
      color: { dark: '#241E18', light: '#FCF9F2' },
    })
      .then((url) => {
        if (!cancelled) {
          setQrDataUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl(null);
          setQrError(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, tab, exportedCode]);

  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  if (!open) {
    return null;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadJson = () => {
    const json = exportSaveJson(game, Date.now());
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astraraiz-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleValidate = (raw = pasteValue) => {
    const decoded = decodeSaveCode(raw);
    if (!decoded.ok) {
      setImportError(decoded.error);
      setPreviewResult(null);
      return;
    }
    setImportError(null);
    setPreviewResult(decoded);
  };

  const handleFileUpload = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setPasteValue(content);
      handleValidate(content);
    };
    reader.readAsText(file);
    ev.target.value = '';
  };

  const handleStartScan = async () => {
    setScanUnsupported(false);
    const win = window as Window & { BarcodeDetector?: BarcodeDetectorCtor };
    if (!win.BarcodeDetector || !navigator.mediaDevices?.getUserMedia) {
      setScanUnsupported(true);
      return;
    }

    try {
      const detector = new win.BarcodeDetector({ formats: ['qr_code'] });
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setScanning(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 50);

      scanTimerRef.current = window.setInterval(() => {
        const video = videoRef.current;
        if (!video || video.readyState < 2) return;
        detector
          .detect(video)
          .then((codes) => {
            const first = codes[0]?.rawValue;
            if (first) {
              setPasteValue(first);
              stopScanner();
              handleValidate(first);
            }
          })
          .catch(() => {});
      }, 350);
    } catch {
      setScanUnsupported(true);
      stopScanner();
    }
  };

  const handleConfirmImport = async () => {
    if (!previewResult || !previewResult.ok) return;
    await importLoadedState(previewResult.state, previewResult.save.savedAt);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181410]/65 p-4 pt-safe pb-safe pl-safe pr-safe"
      role="dialog"
      aria-modal="true"
      aria-label={t('save.modalTitle')}
    >
      <div className="w-full max-w-md max-h-[90dvh] flex flex-col game-card-elevated rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-line flex items-start justify-between gap-2 shrink-0 bg-parchment/70">
          <div>
            <h2 className="font-display text-base font-bold text-ink">{t('save.modalTitle')}</h2>
            <p className="text-[11px] text-ink-muted mt-0.5">{t('save.modalSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopScanner();
              setOpen(false);
            }}
            className="min-w-[36px] min-h-[36px] rounded-lg border border-line bg-card hover:bg-well text-ink-muted hover:text-ink flex items-center justify-center cursor-pointer shrink-0"
            aria-label={t('save.close')}
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="px-4 pt-3 shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-well border border-line">
            <button
              type="button"
              onClick={() => {
                stopScanner();
                setTab('export');
              }}
              className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                tab === 'export'
                  ? 'bg-card text-dew border border-line shadow-xs'
                  : 'text-ink-muted hover:text-ink border border-transparent'
              }`}
            >
              <UploadIcon size={14} />
              <span>{t('save.tabExport')}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('import')}
              className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                tab === 'import'
                  ? 'bg-card text-sap border border-line shadow-xs'
                  : 'text-ink-muted hover:text-ink border border-transparent'
              }`}
            >
              <DownloadIcon size={14} />
              <span>{t('save.tabImport')}</span>
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto astra-scroll p-4 space-y-3">
          {tab === 'export' && (
            <>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-ink-muted">
                  {t('save.codeLabel')}
                </label>
                <textarea
                  readOnly
                  value={exportedCode}
                  rows={3}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full rounded-xl border border-line bg-parchment p-2.5 text-[11px] font-mono text-ink break-all resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="min-h-[42px] rounded-xl game-btn-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <CheckIcon size={14} />
                      <span>{t('save.copied')}</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon size={14} />
                      <span>{t('save.copyCode')}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="min-h-[42px] rounded-xl game-btn-secondary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <DownloadIcon size={14} />
                  <span>{t('save.downloadJson')}</span>
                </button>
              </div>

              <div className="rounded-xl border border-line bg-parchment p-3 flex flex-col items-center gap-2">
                <div className="text-[11px] font-bold text-ink-muted">{t('save.qrTitle')}</div>
                {qrDataUrl && !qrError ? (
                  <img
                    src={qrDataUrl}
                    alt={t('save.qrTitle')}
                    className="w-[210px] h-[210px] rounded-xl border border-line bg-card p-1.5"
                  />
                ) : (
                  <p className="text-[11px] font-semibold text-alert text-center px-2">
                    {t('save.qrTooLarge', { size: exportedCode.length })}
                  </p>
                )}
              </div>
            </>
          )}

          {tab === 'import' && (
            <>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-ink-muted">
                  {t('save.pasteLabel')}
                </label>
                <textarea
                  value={pasteValue}
                  onChange={(e) => {
                    setPasteValue(e.target.value);
                    setImportError(null);
                    setPreviewResult(null);
                  }}
                  placeholder={t('save.pastePlaceholder')}
                  rows={4}
                  className="w-full rounded-xl border border-line bg-parchment p-2.5 text-[11px] font-mono text-ink break-all resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="min-h-[42px] rounded-xl game-btn-secondary text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 px-2">
                  <UploadIcon size={14} />
                  <span>{t('save.uploadJson')}</span>
                  <input
                    type="file"
                    accept=".json,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => (scanning ? stopScanner() : void handleStartScan())}
                  className="min-h-[42px] rounded-xl game-btn-secondary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CameraIcon size={14} />
                  <span>{scanning ? t('save.scanStop') : t('save.scanQr')}</span>
                </button>
              </div>

              {scanning && (
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full rounded-xl border border-dew bg-black aspect-square object-cover"
                />
              )}

              {scanUnsupported && (
                <div className="rounded-lg border border-alert/35 bg-alert-soft px-3 py-2 text-[11px] font-medium text-alert">
                  {t('save.scanUnsupported')}
                </div>
              )}

              <button
                type="button"
                onClick={() => handleValidate()}
                className="w-full min-h-[42px] rounded-xl game-btn-primary text-xs font-bold cursor-pointer"
              >
                {t('save.validateCode')}
              </button>

              {importError && (
                <div className="rounded-lg border border-danger/35 bg-danger-soft px-3 py-2 text-xs font-semibold text-danger">
                  {t(`save.errors.${importError}` as TranslationKey)}
                </div>
              )}

              {previewResult && previewResult.ok && (
                <div className="rounded-xl border border-sap/40 bg-sap-soft p-3 space-y-2">
                  <div className="text-xs font-extrabold text-sap flex items-center gap-1.5">
                    <CheckIcon size={14} />
                    <span>{t('save.previewTitle')}</span>
                  </div>
                  <div className="text-[11px] font-semibold text-ink tabular-nums">
                    {t('save.previewSummary', {
                      lumen: formatDecimal(previewResult.state.run.lumen, game.settings.notation),
                      pollen: formatDecimal(previewResult.state.meta.pollen, game.settings.notation),
                      pollinations: previewResult.state.stats.totalPollinations,
                      achievements: previewResult.state.meta.achievements.length,
                    })}
                  </div>
                  <div className="text-[10.5px] text-ink-muted">
                    {t('save.previewDate', {
                      date: new Date(previewResult.save.savedAt).toLocaleString('pt-BR'),
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleConfirmImport()}
                    className="w-full min-h-[42px] rounded-xl game-btn-primary text-xs font-bold cursor-pointer"
                  >
                    {t('save.confirmImport')}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
