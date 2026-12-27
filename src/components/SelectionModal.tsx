import {Copy, ExternalLink, Trash2, X} from 'lucide-react';
import {useEffect} from 'react';
import {MASKED_PHONE, buildWhatsAppMessage, buildWhatsAppUrl} from '../constants';
import type {
  Professional,
  ServiceLocationType,
  ServiceRequestDetails,
} from '../types';

interface SelectionModalProps {
  isOpen: boolean;
  isAdmin: boolean;
  brandName: string;
  mainWhatsapp: string;
  selectedProfessionals: Professional[];
  serviceRequest: ServiceRequestDetails;
  onChangeServiceRequest: (next: ServiceRequestDetails) => void;
  onClose: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onCopied: () => void;
  onCopyFailed: () => void;
}

const LOCATION_OPTIONS: Array<Exclude<ServiceLocationType, ''>> = [
  'Residência',
  'Empresa',
  'Outro',
];

export function SelectionModal({
  isOpen,
  isAdmin,
  brandName,
  mainWhatsapp,
  selectedProfessionals,
  serviceRequest,
  onChangeServiceRequest,
  onClose,
  onRemove,
  onClear,
  onCopied,
  onCopyFailed,
}: SelectionModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const hasItems = selectedProfessionals.length > 0;
  const hasDescription = serviceRequest.description.trim().length > 0;
  const canSend = hasItems || hasDescription;

  const whatsappUrl = canSend
    ? buildWhatsAppUrl(
        mainWhatsapp,
        brandName,
        selectedProfessionals,
        isAdmin,
        serviceRequest,
      )
    : '#';

  const handleCopyMessage = async () => {
    if (!canSend) return;
    const text = buildWhatsAppMessage(
      brandName,
      selectedProfessionals,
      isAdmin,
      serviceRequest,
    );
    try {
      await navigator.clipboard.writeText(text);
      onCopied();
    } catch {
      onCopyFailed();
    }
  };

  const toggleLocationType = (option: Exclude<ServiceLocationType, ''>) => {
    onChangeServiceRequest({
      ...serviceRequest,
      locationType: serviceRequest.locationType === option ? '' : option,
    });
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="selection-modal-title"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-md flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
          <h3
            id="selection-modal-title"
            className="text-lg font-bold text-slate-900"
          >
            Profissionais Selecionados
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto pr-1">
          <div className="space-y-2.5">
            {!hasItems ? (
              <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs leading-relaxed text-slate-500">
                Nenhum profissional selecionado ainda. Você pode selecionar no
                catálogo ou apenas descrever o serviço abaixo para enviar pelo
                WhatsApp.
              </p>
            ) : (
              selectedProfessionals.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {p.name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-500 tabular-nums">
                      {p.category} · {isAdmin ? p.phone : MASKED_PHONE}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(p.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-1 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remover</span>
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-4">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                Onde será o serviço?
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                {LOCATION_OPTIONS.map((option) => {
                  const active = serviceRequest.locationType === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => toggleLocationType(option)}
                      className={`whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-white text-sky-800 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="service-request-description"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Descreva o serviço que precisa
              </label>
              <textarea
                id="service-request-description"
                rows={3}
                maxLength={600}
                value={serviceRequest.description}
                onChange={(e) =>
                  onChangeServiceRequest({
                    ...serviceRequest,
                    description: e.target.value,
                  })
                }
                placeholder="Ex: Preciso trocar disjuntores em casa, fazer manutenção nos computadores da empresa..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-2 border-t border-slate-200 pt-4">
          {canSend ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <span>
                {hasItems
                  ? 'Enviar Seleção pelo WhatsApp'
                  : 'Enviar Solicitação pelo WhatsApp'}
              </span>
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg bg-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-500"
            >
              Enviar Seleção pelo WhatsApp
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!canSend}
              onClick={handleCopyMessage}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Copiar Pedido</span>
            </button>
            <button
              type="button"
              disabled={!canSend && !serviceRequest.locationType}
              onClick={onClear}
              className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Limpar Lista
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
