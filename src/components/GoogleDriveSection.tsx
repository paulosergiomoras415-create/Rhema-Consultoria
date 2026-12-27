import type {User} from 'firebase/auth';
import {
  ArrowLeftRight,
  CloudUpload,
  ExternalLink,
  FileSpreadsheet,
  FolderDown,
  HardDrive,
  LogOut,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {buildProfessionalsCsvContent} from '../constants';
import {
  DRIVE_CATALOG_FILENAME,
  DRIVE_CSV_FILENAME,
  DriveApiError,
  type DriveFileSummary,
  buildDriveCatalogPayload,
  createDriveJsonFile,
  deleteDriveFile,
  downloadDriveJsonFile,
  listDriveCatalogFiles,
  updateDriveJsonFile,
  uploadDriveCsvFile,
} from '../services/googleDrive';
import type {BrandSettings, Professional} from '../types';
import {ConfirmModal} from './ConfirmModal';
import {GoogleSignInButton} from './GoogleSignInButton';

interface GoogleDriveSectionProps {
  user: User | null;
  accessToken: string | null;
  isSigningIn: boolean;
  authNotice: string | null;
  settings: BrandSettings;
  professionals: Professional[];
  onSignIn: (loginHint?: string) => void;
  onSignOut: () => void;
  onTokenExpired: () => void;
  onLoadCatalogData: (data: {
    brandName: string;
    brandSubtitle: string;
    mainWhatsapp: string;
    logo: string;
    professionals: Professional[];
  }) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type PendingAction =
  | {type: 'overwrite'; file: DriveFileSummary}
  | {type: 'load'; file: DriveFileSummary}
  | {type: 'delete'; file: DriveFileSummary};

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return '—';
  }
}

function formatFileSize(sizeStr?: string): string {
  if (!sizeStr) return '';
  const bytes = Number(sizeStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1).replace('.', ',')} KB`;
  return `${(kb / 1024).toFixed(1).replace('.', ',')} MB`;
}

export function GoogleDriveSection({
  user,
  accessToken,
  isSigningIn,
  authNotice,
  settings,
  professionals,
  onSignIn,
  onSignOut,
  onTokenExpired,
  onLoadCatalogData,
  onNotify,
}: GoogleDriveSectionProps) {
  const [files, setFiles] = useState<DriveFileSummary[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [loginHintEmail, setLoginHintEmail] = useState('');

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof DriveApiError && err.status === 401) {
        setErrorMessage(err.message);
        onTokenExpired();
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir a operação no Google Drive.';
      setErrorMessage(message);
      onNotify(message, 'error');
    },
    [onNotify, onTokenExpired],
  );

  const fetchFiles = useCallback(async () => {
    if (!accessToken) return;
    setIsLoadingFiles(true);
    setErrorMessage(null);
    try {
      const list = await listDriveCatalogFiles(accessToken);
      setFiles(list);
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsLoadingFiles(false);
    }
  }, [accessToken, handleApiError]);

  useEffect(() => {
    if (accessToken && user?.uid) {
      setFiles([]);
      void fetchFiles();
    } else {
      setFiles([]);
      setErrorMessage(null);
    }
  }, [accessToken, user?.uid, fetchFiles]);

  const handleSaveCatalogClick = async () => {
    if (!accessToken) return;
    const existing = files.find(
      (f) =>
        f.name === DRIVE_CATALOG_FILENAME && f.mimeType === 'application/json',
    );
    if (existing) {
      setPendingAction({type: 'overwrite', file: existing});
      return;
    }

    setIsBusy(true);
    setErrorMessage(null);
    try {
      const payload = buildDriveCatalogPayload(settings, professionals);
      await createDriveJsonFile(accessToken, DRIVE_CATALOG_FILENAME, payload);
      onNotify('Catálogo salvo no Google Drive com sucesso!');
      await fetchFiles();
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsBusy(false);
    }
  };

  const handleUploadCsvClick = async () => {
    if (!accessToken) return;
    setIsBusy(true);
    setErrorMessage(null);
    try {
      const csv = buildProfessionalsCsvContent(professionals);
      await uploadDriveCsvFile(accessToken, DRIVE_CSV_FILENAME, csv);
      onNotify('Planilha CSV enviada para o Google Drive!');
      await fetchFiles();
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmPendingAction = async () => {
    if (!accessToken || !pendingAction) return;
    const action = pendingAction;
    setPendingAction(null);
    setIsBusy(true);
    setErrorMessage(null);

    try {
      if (action.type === 'overwrite') {
        const payload = buildDriveCatalogPayload(settings, professionals);
        await updateDriveJsonFile(
          accessToken,
          action.file.id,
          action.file.name,
          payload,
        );
        onNotify(`Arquivo "${action.file.name}" atualizado no Google Drive!`);
        await fetchFiles();
        return;
      }

      if (action.type === 'load') {
        const raw = await downloadDriveJsonFile(accessToken, action.file.id);
        const parsed: unknown = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('O arquivo do Drive não contém um catálogo válido.');
        }
        const obj = parsed as Record<string, unknown>;
        if (!Array.isArray(obj.professionals)) {
          throw new Error('O arquivo não possui a lista de profissionais.');
        }
        onLoadCatalogData({
          brandName:
            typeof obj.brandName === 'string' && obj.brandName.trim()
              ? obj.brandName
              : settings.brandName,
          brandSubtitle:
            typeof obj.brandSubtitle === 'string'
              ? obj.brandSubtitle
              : settings.brandSubtitle,
          mainWhatsapp:
            typeof obj.mainWhatsapp === 'string'
              ? obj.mainWhatsapp
              : settings.mainWhatsapp,
          logo: typeof obj.logo === 'string' ? obj.logo : '',
          professionals: obj.professionals as Professional[],
        });
        onNotify('Catálogo carregado do Google Drive!');
        return;
      }

      if (action.type === 'delete') {
        await deleteDriveFile(accessToken, action.file.id);
        onNotify(`Arquivo "${action.file.name}" excluído do Google Drive.`);
        await fetchFiles();
      }
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsBusy(false);
    }
  };

  if (!user || !accessToken) {
    return (
      <div className="p-6 sm:p-8">
        <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-slate-50 p-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-sky-200 bg-white text-sky-700">
            <HardDrive className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            Conectar ao Google Drive
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Conecte sua conta Google para salvar, atualizar, restaurar e enviar
            planilhas do catálogo diretamente para o seu{' '}
            <strong>Google Drive</strong>. O aplicativo acessa apenas os
            arquivos criados por ele.
          </p>

          {(authNotice || errorMessage) && (
            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {authNotice || errorMessage}
            </p>
          )}

          <div className="mx-auto mt-5 max-w-sm text-left">
            <label
              htmlFor="drive-login-hint"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              E-mail do Gmail (opcional)
            </label>
            <input
              id="drive-login-hint"
              type="email"
              value={loginHintEmail}
              onChange={(e) => setLoginHintEmail(e.target.value)}
              placeholder="ex.: cliente@gmail.com"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
            />
            <p className="mt-1 text-[11px] leading-snug text-slate-500">
              Você ou seu cliente podem informar o Gmail desejado ou deixar em
              branco para escolher qualquer conta na próxima tela.
            </p>
          </div>

          <div className="mt-4 flex justify-center">
            <GoogleSignInButton
              onClick={() => onSignIn(loginHintEmail.trim() || undefined)}
              disabled={isSigningIn}
              label={
                isSigningIn ? 'Conectando...' : 'Entrar com o Google'
              }
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900">
            Conectado ao Google Drive
          </p>
          <p className="truncate text-xs text-slate-600">
            {user.displayName ? `${user.displayName} · ` : ''}
            {user.email}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Ao compartilhar o link, cada cliente pode conectar e usar o próprio
            Gmail sem alterar a sua conta.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isSigningIn || isBusy}
            onClick={() => onSignIn()}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100 disabled:opacity-60"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isSigningIn ? 'Trocando...' : 'Trocar E-mail'}</span>
          </button>
          <button
            type="button"
            disabled={isSigningIn || isBusy}
            onClick={onSignOut}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Desconectar</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => void handleSaveCatalogClick()}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-sky-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-800 disabled:opacity-60"
        >
          <CloudUpload className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Salvar Catálogo no Drive</span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => void handleUploadCsvClick()}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60"
        >
          <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Enviar Planilha CSV</span>
        </button>

        <button
          type="button"
          disabled={isLoadingFiles || isBusy}
          onClick={() => void fetchFiles()}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 shrink-0 ${isLoadingFiles ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Atualizar Lista</span>
        </button>
      </div>

      {errorMessage && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => void fetchFiles()}
            className="font-semibold underline hover:no-underline"
          >
            Tentar novamente
          </button>
        </div>
      )}

      <div>
        <h4 className="mb-2.5 text-sm font-bold text-slate-900">
          Arquivos do catálogo no seu Google Drive
        </h4>

        {isLoadingFiles ? (
          <div className="space-y-2">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-14 animate-pulse rounded-lg border border-slate-200 bg-slate-100"
              />
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
            <p className="text-sm font-medium text-slate-600">
              Nenhum arquivo salvo ainda no seu Google Drive.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Clique em <strong>Salvar Catálogo no Drive</strong> para criar seu
              backup online com profissionais, marca e logo.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
            {files.map((file) => {
              const isJson = file.mimeType === 'application/json';
              const sizeText = formatFileSize(file.size);
              return (
                <div
                  key={file.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {file.name}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {isJson ? 'Catálogo JSON' : 'Planilha CSV'} · Atualizado
                      em {formatDateTime(file.modifiedTime)}
                      {sizeText ? ` · ${sizeText}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isJson && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setPendingAction({type: 'load', file})}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100 disabled:opacity-60"
                      >
                        <FolderDown className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Carregar</span>
                      </button>
                    )}

                    {file.webViewLink && (
                      <a
                        href={file.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Abrir</span>
                      </a>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setPendingAction({type: 'delete', file})}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Excluir</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={pendingAction !== null}
        title={
          pendingAction?.type === 'overwrite'
            ? 'Atualizar arquivo no Google Drive'
            : pendingAction?.type === 'load'
              ? 'Carregar catálogo do Google Drive'
              : 'Excluir arquivo do Google Drive'
        }
        description={
          pendingAction?.type === 'overwrite'
            ? `Deseja substituir o conteúdo do arquivo "${pendingAction.file.name}" no seu Google Drive com os dados atuais (${professionals.length} profissionais, marca e logo)?`
            : pendingAction?.type === 'load'
              ? `Deseja substituir a lista e a marca atuais pelos dados salvos em "${pendingAction.file.name}"?`
              : pendingAction?.type === 'delete'
                ? `Tem certeza que deseja excluir o arquivo "${pendingAction.file.name}" do seu Google Drive? Essa ação não pode ser desfeita.`
                : ''
        }
        confirmLabel={
          pendingAction?.type === 'overwrite'
            ? 'Atualizar arquivo'
            : pendingAction?.type === 'load'
              ? 'Carregar dados'
              : 'Excluir do Drive'
        }
        onConfirm={() => void handleConfirmPendingAction()}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
