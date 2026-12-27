import {Check, Pencil, Plus, Trash2} from 'lucide-react';
import {MASKED_ADDRESS, MASKED_PHONE, getPersonInitials} from '../constants';
import type {Availability, Professional} from '../types';

interface ProfessionalCardProps {
  professional: Professional;
  isSelected: boolean;
  isAdmin: boolean;
  onToggleSelect: (id: string) => void;
  onEdit: (professional: Professional) => void;
  onRequestDelete: (professional: Professional) => void;
}

const AVAILABILITY_TEXT_STYLES: Record<Availability, string> = {
  Disponível: 'text-emerald-700',
  'Sob Consulta': 'text-amber-700',
  Indisponível: 'text-rose-700',
};

export function ProfessionalCard({
  professional,
  isSelected,
  isAdmin,
  onToggleSelect,
  onEdit,
  onRequestDelete,
}: ProfessionalCardProps) {
  const initials = getPersonInitials(professional.name);
  const availabilityColor = AVAILABILITY_TEXT_STYLES[professional.availability];

  return (
    <article className="print-card flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-slate-300">
      <div>
        <div className="mb-4 flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-100">
            {professional.photo ? (
              <img
                src={professional.photo}
                alt={professional.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-sm font-semibold text-slate-600">
                {initials}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-bold leading-snug text-slate-900">
              {professional.name}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="font-medium text-sky-700">
                {professional.category}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className={`font-semibold ${availabilityColor}`}>
                {professional.availability}
              </span>
            </div>
          </div>
        </div>

        <p className="mb-5 text-sm leading-relaxed text-slate-600">
          {professional.description}
        </p>

        <dl className="mb-5 space-y-1.5 border-t border-slate-100 pt-4 text-xs text-slate-600">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="shrink-0 text-slate-400">Local</dt>
            <dd className="text-right font-medium text-slate-700">
              {isAdmin
                ? `${professional.neighborhood} - ${professional.city}/${professional.state}`
                : MASKED_ADDRESS}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="shrink-0 text-slate-400">Contato</dt>
            <dd className="text-right font-medium tabular-nums text-slate-700">
              {isAdmin ? professional.phone : MASKED_PHONE}
            </dd>
          </div>
        </dl>
      </div>

      <div className="no-print flex flex-col gap-2">
        <button
          type="button"
          onClick={() => onToggleSelect(professional.id)}
          className={`inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-1 ${
            isSelected
              ? 'bg-emerald-700 text-white hover:bg-emerald-800'
              : 'border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100'
          }`}
        >
          {isSelected ? (
            <>
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Selecionado</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Selecionar Profissional</span>
            </>
          )}
        </button>

        {isAdmin && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => onEdit(professional)}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
            >
              <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Editar</span>
            </button>
            <button
              type="button"
              onClick={() => onRequestDelete(professional)}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Excluir</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
