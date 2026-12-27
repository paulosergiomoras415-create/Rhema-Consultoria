import {FileSpreadsheet, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {SpreadsheetImportResult} from '../utils/spreadsheetImport';

export type ImportMode = 'append' | 'replace';

interface ImportPreviewModalProps {
  result: SpreadsheetImportResult | null;
  existingCount: number;
  onConfirm: (mode: ImportMode, skipDuplicates: boolean) => void;
  onCancel: () => void;
}

export function ImportPreviewModal({
  result,
  existingCount,
  onConfirm,
  onCancel,
}: ImportPreviewModalProps) {
  const [mode, setMode] = useState<ImportMode>('append');
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  useEffect(() => {
    if (!result) return;
    setMode('append');
    setSkipDuplicates(true);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [result, onCancel]);

  if (!result) return null;

  const previewRows = result.professionals.slice(0, 6);
  const remaining = result.professionals.length - previewRows.length;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-preview-title"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <FileSpreadsheet
              className="h-5 w-5 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h3
                id="import-preview-title"
                className="truncate text-lg font-bold text-slate-900"
              >
                Importar Planilha
              </h3>
              <p className="truncate text-xs text-slate-500">
                {result.fileName} ·{' '}
                <span className="tabular-nums font-medium text-slate-700">
                  {result.professionals.length}{' '}
                  {result.professionals.length === 1
                    ? 'profissional encontrado'
                    : 'profissionais encontrados'}
                </span>
                {result.skippedRows > 0 && (
                  <>
                    {' '}
                    · {result.skippedRows}{' '}
                    {result.skippedRows === 1
                      ? 'linha ignorada'
                      : 'linhas ignoradas'}
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="Fechar"
            className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {result.missingColumns.length > 0 && (
          <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Colunas não encontradas (serão preenchidas com padrão):{' '}
            <strong>{result.missingColumns.join(', ')}</strong>.
          </p>
        )}

        <div className="mb-4 flex-1 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-semibold">Nome</th>
                <th className="px-3 py-2 font-semibold">Categoria</th>
                <th className="px-3 py-2 font-semibold">Telefone</th>
                <th className="px-3 py-2 font-semibold">Local</th>
                <th className="px-3 py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {previewRows.map((prof) => (
                <tr key={prof.id} className="bg-white">
                  <td className="px-3 py-2 font-medium text-slate-900">
                    {prof.name}
                  </td>
                  <td className="px-3 py-2 text-slate-700">{prof.category}</td>
                  <td className="px-3 py-2 tabular-nums text-slate-600">
                    {prof.phone || '—'}
                  </td>
                  <td className="px-3 py-2 text-slate-600">
                    {prof.neighborhood || prof.city || prof.state
                      ? `${prof.neighborhood}${prof.city ? ` - ${prof.city}` : ''}${prof.state ? `/${prof.state}` : ''}`
                      : '—'}
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {prof.availability}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {remaining > 0 && (
            <p className="border-t border-slate-100 bg-slate-50 px-3 py-2 text-center text-xs text-slate-500">
              + {remaining}{' '}
              {remaining === 1
                ? 'outro profissional'
                : 'outros profissionais'}{' '}
              na planilha
            </p>
          )}
        </div>

        <div className="mb-4 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
          <p className="font-semibold text-slate-800">
            Como deseja salvar estes cadastros?
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:gap-5">
            <label className="flex cursor-pointer items-center gap-2 text-slate-700">
              <input
                type="radio"
                name="import-mode"
                checked={mode === 'append'}
                onChange={() => setMode('append')}
                className="text-sky-700 focus:ring-sky-600"
              />
              <span>Adicionar aos atuais ({existingCount})</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-slate-700">
              <input
                type="radio"
                name="import-mode"
                checked={mode === 'replace'}
                onChange={() => setMode('replace')}
                className="text-rose-700 focus:ring-rose-600"
              />
              <span>Substituir lista atual</span>
            </label>
          </div>

          {mode === 'append' && (
            <label className="flex cursor-pointer items-center gap-2 pt-1 text-slate-600">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
              />
              <span>Ignorar duplicados (mesmo nome e telefone)</span>
            </label>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onConfirm(mode, skipDuplicates)}
            className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            Cadastrar {result.professionals.length}{' '}
            {result.professionals.length === 1
              ? 'Profissional'
              : 'Profissionais'}
          </button>
        </div>
      </div>
    </div>
  );
}
