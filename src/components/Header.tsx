import {Lock, LogOut, ShoppingBag} from 'lucide-react';
import {getBrandInitials} from '../constants';

interface HeaderProps {
  brandName: string;
  logo: string;
  selectedCount: number;
  isAdmin: boolean;
  onOpenSelection: () => void;
  onOpenAdminLogin: () => void;
  onLogoutAdmin: () => void;
}

export function Header({
  brandName,
  logo,
  selectedCount,
  isAdmin,
  onOpenSelection,
  onOpenAdminLogin,
  onLogoutAdmin,
}: HeaderProps) {
  const initials = getBrandInitials(brandName);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <a
          href="#catalogo"
          className="flex min-w-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 rounded-lg"
        >
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border ${
              logo
                ? 'border-slate-200 bg-white'
                : 'border-sky-200 bg-sky-50'
            }`}
          >
            {logo ? (
              <img
                src={logo}
                alt={`Logo ${brandName}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain p-0.5"
              />
            ) : (
              <span className="text-sm font-bold tracking-tight text-sky-800">
                {initials}
              </span>
            )}
          </div>
          <span className="truncate whitespace-nowrap text-base font-bold tracking-tight text-slate-900 sm:text-lg">
            {brandName}
          </span>
        </a>

        <div className="no-print flex shrink-0 items-center gap-2 sm:gap-3">
          {isAdmin ? (
            <button
              type="button"
              onClick={onLogoutAdmin}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:px-3.5 sm:text-sm"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Bloquear Admin</span>
              <span className="sm:hidden">Sair</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 sm:px-3.5 sm:text-sm"
            >
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Área Restrita</span>
              <span className="sm:hidden">Admin</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSelection}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 sm:px-4 sm:text-sm"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Selecionados</span>
            <span className="tabular-nums opacity-90">({selectedCount})</span>
          </button>
        </div>
      </div>
    </header>
  );
}
