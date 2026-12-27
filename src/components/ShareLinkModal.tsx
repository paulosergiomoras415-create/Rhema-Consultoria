import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  RefreshCw,
  X,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {getPublicShareBaseUrl} from '../utils/shareCatalog';

type LinkMode = 'embedded' | 'social';

interface ShareLinkModalProps {
  isOpen: boolean;
  shareUrl: string;
  urlLength: number;
  lastUpdatedAt: string;
  isRefreshing: boolean;
  hasLogo: boolean;
  includeLogo: boolean;
  logoIncluded: boolean;
  logoPreview: string;
  omittedLogoForSize: boolean;
  tooLarge: boolean;
  onRefreshLink: () => void;
  onToggleIncludeLogo: (next: boolean) => void;
  onClose: () => void;
  onExportBackup: () => void;
  onCopySuccess: () => void;
  onCopyError: () => void;
}

export function ShareLinkModal({
  isOpen,
  shareUrl,
  urlLength,
  lastUpdatedAt,
  isRefreshing,
  hasLogo,
  includeLogo,
  logoIncluded,
  logoPreview,
  omittedLogoForSize,
  tooLarge,
  onRefreshLink,
  onToggleIncludeLogo,
  onClose,
  onExportBackup,
  onCopySuccess,
  onCopyError,
}: ShareLinkModalProps) {
  const [mode, setMode] = useState<LinkMode>('embedded');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCopied(false);
    setMode('embedded');
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const shortSocialUrl = getPublicShareBaseUrl();
  const activeUrl = mode === 'social' ? shortSocialUrl : shareUrl;
  const activeLength = mode === 'social' ? shortSocialUrl.length : urlLength;
  const formattedLength = new Intl.NumberFormat('pt-BR').format(activeLength);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeUrl);
      setCopied(true);
      onCopySuccess();
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      onCopyError();
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-link-modal-title"
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link2 className="h-5 w-5 text-sky-700" aria-hidden="true" />
            <h3
              id="share-link-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              Compartilhar Catálogo
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('embedded');
              setCopied(false);
            }}
            className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'embedded'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Link Atualizado
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('social');
              setCopied(false);
            }}
            className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'social'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Instagram / Facebook
          </button>
        </div>

        {mode === 'social' ? (
          <div className="mb-3 space-y-2">
            <p className="text-xs leading-relaxed text-slate-600">
              Link limpo e curto, ideal para colocar na bio do{' '}
              <strong>Instagram</strong>, Stories e posts no{' '}
              <strong>Facebook</strong>.
            </p>
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
              Sem um banco de dados na nuvem (Firebase), este link curto abre
              apenas a versão padrão publicada — não inclui as alterações salvas
              no seu navegador.
            </p>
          </div>
        ) : (
          <>
            <p className="mb-3 text-xs leading-relaxed text-slate-600">
              Atualize sempre que editar profissionais, marca ou logo para que o
              link compartilhado leve os dados mais recentes (sem a senha de
              administrador).
            </p>

            <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-sky-900">
                  Sincronizar link com as edições
                </p>
                {lastUpdatedAt && (
                  <p className="text-[11px] tabular-nums text-sky-700">
                    Atualizado às {lastUpdatedAt}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={isRefreshing}
                onClick={onRefreshLink}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sky-800 disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 shrink-0 ${isRefreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Atualizar Informações</span>
              </button>
            </div>

            {hasLogo && (
              <label className="mb-3 flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={includeLogo}
                    onChange={(e) => onToggleIncludeLogo(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
                  />
                  <span className="font-semibold text-slate-800">
                    Incluir logo no link
                  </span>
                </div>
                <span className="tabular-nums text-slate-500">
                  {formattedLength} caracteres
                </span>
              </label>
            )}

            {logoIncluded && logoPreview && (
              <div className="mb-3 flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white">
                  <img
                    src={logoPreview}
                    alt="Logo incluída no link"
                    className="h-full w-full object-contain p-0.5"
                  />
                </div>
                <p className="text-xs font-medium text-emerald-900">
                  Logo ultra-compactada incluída neste link.
                </p>
              </div>
            )}

            {omittedLogoForSize && (
              <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                O catálogo ficou grande demais para incluir a logo neste link.
                Use o <strong>Backup (.json)</strong> para transferir tudo com
                imagens.
              </p>
            )}

            {tooLarge && (
              <p className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs leading-relaxed text-rose-900">
                O catálogo está muito extenso para um único link. Recomendamos
                baixar e compartilhar o arquivo <strong>Backup (.json)</strong>.
              </p>
            )}
          </>
        )}

        <div className="mb-4">
          <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
            <label htmlFor="generated-share-url" className="font-medium">
              {mode === 'social'
                ? 'Link curto para redes sociais'
                : 'Link atualizado com dados'}
            </label>
            <span className="tabular-nums">{formattedLength} caracteres</span>
          </div>
          <input
            id="generated-share-url"
            type="text"
            readOnly
            value={activeUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
          />
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Link Copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {mode === 'social'
                    ? 'Copiar Link Curto'
                    : 'Copiar Link Atualizado'}
                </span>
              </>
            )}
          </button>

          {activeUrl.length > 1800 ? (
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    `Confira o catálogo:\n${activeUrl}`,
                  );
                  setCopied(true);
                  onCopySuccess();
                  window.setTimeout(() => setCopied(false), 2500);
                } catch {
                  onCopyError();
                }
              }}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Copiar Mensagem p/ WhatsApp</span>
            </button>
          ) : (
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Confira o catálogo:\n${activeUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Compartilhar no WhatsApp</span>
            </a>
          )}

          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Baixar Backup Completo (.json)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
