import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { formatDecimal, type GameState } from '../../core';
import {
  fetchGlobalRank,
  getAccountErrorMessage,
  loginAccount,
  type LoginSuccess,
  type RankEntry,
} from '../../persistence';
import { useGameStore } from '../../store/useGameStore';
import { CloseIcon, PlanetEmblem, TrophyIcon } from '../icons/GameIcons';

function formatRelativeTime(ts: number | null): string {
  if (!ts) return 'ainda não';
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 10) return 'agora mesmo';
  if (sec < 60) return `há ${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `há ${min} min`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `há ${hr}h`;
  return `há ${Math.floor(hr / 24)}d`;
}

export function RankModal() {
  const open = useGameStore((s) => s.rankModalOpen);
  if (!open) {
    return null;
  }
  return <RankModalBody />;
}

function RankModalBody() {
  const account = useGameStore((s) => s.account);
  const cloudSyncStatus = useGameStore((s) => s.cloudSyncStatus);
  const setRankModalOpen = useGameStore((s) => s.setRankModalOpen);
  const setAccount = useGameStore((s) => s.setAccount);
  const logoutAccount = useGameStore((s) => s.logoutAccount);
  const syncCloudNow = useGameStore((s) => s.syncCloudNow);
  const importLoadedState = useGameStore((s) => s.importLoadedState);

  const [nameInput, setNameInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [conflict, setConflict] = useState<{
    session: LoginSuccess['session'];
    cloudState: GameState;
    cloudUpdatedAt: number;
    cloudScoreText: string;
    localScoreText: string;
    cloudIsBigger: boolean;
  } | null>(null);

  const [rankLoading, setRankLoading] = useState(true);
  const [rankError, setRankError] = useState<string | null>(null);
  const [entries, setEntries] = useState<RankEntry[]>([]);
  const [myRank, setMyRank] = useState<RankEntry | null>(null);

  const loadRank = useCallback(async (meName?: string) => {
    setRankLoading(true);
    setRankError(null);
    const res = await fetchGlobalRank(meName);
    if (res.ok) {
      setEntries(res.entries);
      setMyRank(res.me);
    } else {
      setRankError(getAccountErrorMessage(res.error));
    }
    setRankLoading(false);
  }, []);

  useEffect(() => {
    void loadRank(account?.name);
  }, [account?.name, loadRank]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setRankModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setRankModalOpen]);

  const handleLogin = async (ev: FormEvent) => {
    ev.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    const res = await loginAccount(nameInput, pinInput);
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(getAccountErrorMessage(res.error));
      return;
    }

    const localGame = useGameStore.getState().game;
    const localTotal = localGame.stats.totalLumenAllTime;
    const hasLocalProgress = localTotal.gt(0);

    if (res.created || !res.cloudSave) {
      setAccount(res.session);
      setInfoMsg(res.created ? 'Conta criada! Salvando seu progresso...' : 'Conectado! Salvando...');
      setPinInput('');
      await useGameStore.getState().syncCloudNow();
      void loadRank(res.session.name);
      return;
    }

    // Existing account with cloud save
    if (!hasLocalProgress) {
      setAccount(res.session);
      await importLoadedState(res.cloudSave.state, res.cloudSave.updatedAt);
      setInfoMsg('Progresso restaurado da nuvem!');
      setPinInput('');
      void loadRank(res.session.name);
      return;
    }

    // Both local and cloud have progress — let the player pick cleanly
    const cloudTotal = res.cloudSave.state.stats.totalLumenAllTime;
    setConflict({
      session: res.session,
      cloudState: res.cloudSave.state,
      cloudUpdatedAt: res.cloudSave.updatedAt,
      cloudScoreText: formatDecimal(cloudTotal, localGame.settings.notation),
      localScoreText: formatDecimal(localTotal, localGame.settings.notation),
      cloudIsBigger: cloudTotal.gte(localTotal),
    });
    setPinInput('');
  };

  const chooseCloud = async () => {
    if (!conflict) return;
    setAccount(conflict.session);
    const chosen = conflict;
    setConflict(null);
    await importLoadedState(chosen.cloudState, chosen.cloudUpdatedAt);
    setInfoMsg('Progresso da nuvem carregado!');
    void loadRank(chosen.session.name);
  };

  const chooseLocal = async () => {
    if (!conflict) return;
    setAccount(conflict.session);
    const sessionName = conflict.session.name;
    setConflict(null);
    await syncCloudNow();
    setInfoMsg('Progresso deste aparelho salvo na nuvem!');
    void loadRank(sessionName);
  };

  const handleManualSync = async () => {
    setErrorMsg(null);
    const ok = await syncCloudNow();
    if (ok) {
      setInfoMsg('Salvo na nuvem!');
      void loadRank(account?.name);
    } else {
      setErrorMsg('Não foi possível salvar agora.');
    }
  };

  const meInTopList = myRank ? entries.some((e) => e.rank === myRank.rank && e.name === myRank.name) : false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181410]/60 p-3 sm:p-4 pt-safe pb-safe overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Rank Global e Conta"
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) {
          setRankModalOpen(false);
        }
      }}
    >
      <div className="w-full max-w-md my-auto max-h-[90dvh] flex flex-col game-card-elevated rounded-2xl overflow-hidden text-ink">
        {/* Header */}
        <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-line bg-card shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-lumen-soft border border-lumen/35 text-lumen flex items-center justify-center shrink-0">
              <TrophyIcon size={17} />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-ink leading-tight">
                Rank Global &amp; Conta
              </h2>
              <p className="text-[11px] text-ink-muted truncate">
                Salve seu jogo e dispute o topo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRankModalOpen(false)}
            aria-label="Fechar rank"
            className="min-w-[34px] min-h-[34px] rounded-lg border border-line bg-parchment hover:bg-well text-ink-muted hover:text-ink flex items-center justify-center cursor-pointer shrink-0"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 space-y-4 overflow-y-auto astra-scroll flex-1 min-h-0">
          {/* Conflict chooser */}
          {conflict ? (
            <div className="rounded-xl border border-lumen/45 bg-lumen-soft p-3.5 space-y-3">
              <p className="text-xs font-bold text-ink">
                Encontramos progresso na nuvem e neste aparelho. Qual deseja manter?
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={chooseCloud}
                  className={`rounded-xl border p-2.5 text-left cursor-pointer transition ${
                    conflict.cloudIsBigger
                      ? 'border-sap bg-sap-soft ring-2 ring-sap/30'
                      : 'border-line bg-card hover:bg-well'
                  }`}
                >
                  <div className="text-[11px] font-bold text-sap">Nuvem</div>
                  <div className="text-sm font-extrabold tabular-nums text-ink">
                    {conflict.cloudScoreText} LM
                  </div>
                  {conflict.cloudIsBigger && (
                    <div className="text-[10px] font-semibold text-sap mt-0.5">Recomendado</div>
                  )}
                </button>
                <button
                  type="button"
                  onClick={chooseLocal}
                  className={`rounded-xl border p-2.5 text-left cursor-pointer transition ${
                    !conflict.cloudIsBigger
                      ? 'border-sap bg-sap-soft ring-2 ring-sap/30'
                      : 'border-line bg-card hover:bg-well'
                  }`}
                >
                  <div className="text-[11px] font-bold text-dew">Este aparelho</div>
                  <div className="text-sm font-extrabold tabular-nums text-ink">
                    {conflict.localScoreText} LM
                  </div>
                  {!conflict.cloudIsBigger && (
                    <div className="text-[10px] font-semibold text-sap mt-0.5">Recomendado</div>
                  )}
                </button>
              </div>
            </div>
          ) : account ? (
            /* Logged in strip */
            <div className="rounded-xl border border-sap/35 bg-sap-soft p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-ink truncate">
                  {account.name}
                </div>
                <div className="text-[11px] text-ink-muted">
                  {cloudSyncStatus === 'syncing'
                    ? 'Salvando na nuvem...'
                    : cloudSyncStatus === 'offline'
                      ? 'Sem conexão (salvo localmente)'
                      : `Salvo na nuvem ${formatRelativeTime(account.lastSyncedAt)}`}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={cloudSyncStatus === 'syncing'}
                  className="min-h-[34px] rounded-lg game-btn-primary px-3 text-[11px] font-bold cursor-pointer disabled:opacity-60"
                >
                  Salvar agora
                </button>
                <button
                  type="button"
                  onClick={() => {
                    logoutAccount();
                    setInfoMsg(null);
                  }}
                  className="min-h-[34px] rounded-lg border border-line bg-card hover:bg-well px-2.5 text-[11px] font-bold text-ink-muted cursor-pointer"
                >
                  Sair
                </button>
              </div>
            </div>
          ) : (
            /* Login / Create form */
            <form onSubmit={handleLogin} className="rounded-xl border border-line bg-parchment p-3 space-y-2.5">
              <div className="text-[11px] text-ink-muted leading-snug">
                Escolha um <strong className="text-ink">apelido</strong> e um{' '}
                <strong className="text-ink">PIN</strong> para salvar na nuvem e entrar no rank.
                Se o apelido ainda não existir, criamos na hora!
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-2">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Apelido (3-16)"
                  maxLength={16}
                  autoComplete="username"
                  required
                  className="min-h-[40px] rounded-lg border border-line bg-card px-3 text-xs font-semibold text-ink placeholder:text-ink-muted/70 focus:outline-none focus:ring-2 focus:ring-sap/40"
                />
                <input
                  type="password"
                  inputMode="numeric"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="PIN (4+)"
                  maxLength={12}
                  autoComplete="current-password"
                  required
                  className="min-h-[40px] rounded-lg border border-line bg-card px-3 text-xs font-semibold text-ink placeholder:text-ink-muted/70 focus:outline-none focus:ring-2 focus:ring-sap/40"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[40px] rounded-xl game-btn-primary text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Entrando...' : 'Entrar / Criar conta'}
              </button>
            </form>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-[11px] font-semibold text-danger">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="rounded-lg border border-sap/30 bg-sap-soft px-3 py-2 text-[11px] font-semibold text-sap">
              {infoMsg}
            </div>
          )}

          {/* Global Rank Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">
                Top 50 — Lumen Total
              </h3>
              <button
                type="button"
                onClick={() => void loadRank(account?.name)}
                disabled={rankLoading}
                className="text-[11px] font-bold text-sap hover:underline cursor-pointer disabled:opacity-50"
              >
                {rankLoading ? 'Atualizando...' : 'Atualizar'}
              </button>
            </div>

            {rankError ? (
              <div className="rounded-xl border border-line bg-parchment p-4 text-center text-xs text-ink-muted">
                {rankError}
              </div>
            ) : rankLoading && entries.length === 0 ? (
              <div className="rounded-xl border border-line bg-parchment p-5 text-center text-xs text-ink-muted">
                Carregando ranking...
              </div>
            ) : entries.length === 0 ? (
              <div className="rounded-xl border border-line bg-parchment p-5 text-center text-xs text-ink-muted">
                Ninguém no ranking ainda. Crie sua conta para ser o #1!
              </div>
            ) : (
              <div className="rounded-xl border border-line bg-card divide-y divide-line overflow-hidden">
                {entries.map((entry) => {
                  const isMe =
                    account !== null && entry.name.toLowerCase() === account.name.toLowerCase();
                  const medalColor =
                    entry.rank === 1
                      ? 'text-[#B7791F] bg-[#FEF3C7] border-[#F59E0B]/40'
                      : entry.rank === 2
                        ? 'text-[#475569] bg-[#E2E8F0] border-[#94A3B8]/40'
                        : entry.rank === 3
                          ? 'text-[#9A3412] bg-[#FFEDD5] border-[#FB923C]/40'
                          : 'text-ink-muted bg-parchment border-line';
                  return (
                    <div
                      key={`${entry.rank}-${entry.name}`}
                      className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                        isMe ? 'bg-lumen-soft font-bold' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`min-w-[26px] h-[22px] rounded-md border text-[10.5px] font-extrabold tabular-nums flex items-center justify-center shrink-0 ${medalColor}`}
                        >
                          {entry.rank}
                        </span>
                        <span className="truncate text-ink">{entry.name}</span>
                        {entry.planet && (
                          <PlanetEmblem
                            id={entry.planet as 'gaia' | 'cristalia' | 'ignis' | 'vespera' | 'eter'}
                            size={13}
                            className="shrink-0 opacity-85"
                          />
                        )}
                      </div>
                      <span className="text-[11px] font-extrabold text-lumen tabular-nums whitespace-nowrap shrink-0">
                        {entry.scoreText} LM
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {myRank && !meInTopList && (
              <div className="rounded-xl border border-lumen/40 bg-lumen-soft px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="min-w-[26px] h-[22px] rounded-md border border-lumen/40 bg-card text-[10.5px] font-extrabold tabular-nums flex items-center justify-center text-lumen">
                    #{myRank.rank}
                  </span>
                  <span className="truncate text-ink">{myRank.name} (você)</span>
                </div>
                <span className="text-[11px] font-extrabold text-lumen tabular-nums">
                  {myRank.scoreText} LM
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
