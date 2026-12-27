import type {User} from 'firebase/auth';
import {Search} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AdminLoginModal} from './components/AdminLoginModal';
import {AdminPanel} from './components/AdminPanel';
import {ConfirmModal} from './components/ConfirmModal';
import {Header} from './components/Header';
import {
  ImportPreviewModal,
  type ImportMode,
} from './components/ImportPreviewModal';
import {ProfessionalCard} from './components/ProfessionalCard';
import {SelectionModal} from './components/SelectionModal';
import {ShareLinkModal} from './components/ShareLinkModal';
import {Toast} from './components/Toast';
import {
  DEFAULT_PROFESSIONALS,
  DEFAULT_SETTINGS,
  STORAGE_KEYS,
  exportProfessionalsCsv,
} from './constants';
import {
  clearAccessToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './services/googleAuth';
import {exportCatalogPdf} from './utils/pdfExport';
import {
  buildShareableCatalogUrl,
  exportCatalogBackupJson,
  hasCatalogHash,
  parseCatalogBackupJson,
  readCatalogFromHash,
} from './utils/shareCatalog';
import {
  downloadSpreadsheetTemplate,
  parseProfessionalsSpreadsheet,
  type SpreadsheetImportResult,
} from './utils/spreadsheetImport';
import type {
  AdminTab,
  BrandSettings,
  Professional,
  ServiceRequestDetails,
  ToastMessage,
  ToastTone,
} from './types';

const EMPTY_SERVICE_REQUEST: ServiceRequestDetails = {
  locationType: '',
  description: '',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [professionals, setProfessionals] = useState<Professional[]>(() =>
    loadFromStorage<Professional[]>(
      STORAGE_KEYS.professionals,
      DEFAULT_PROFESSIONALS,
    ),
  );
  const [settings, setSettings] = useState<BrandSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadFromStorage<Partial<BrandSettings>>(
      STORAGE_KEYS.settings,
      DEFAULT_SETTINGS,
    ),
  }));
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    loadFromStorage<string[]>(STORAGE_KEYS.selected, []),
  );
  const [serviceRequest, setServiceRequest] = useState<ServiceRequestDetails>(
    () => ({
      ...EMPTY_SERVICE_REQUEST,
      ...loadFromStorage<Partial<ServiceRequestDetails>>(
        STORAGE_KEYS.serviceRequest,
        EMPTY_SERVICE_REQUEST,
      ),
    }),
  );

  const [isAdmin, setIsAdmin] = useState(false);
  const [adminTab, setAdminTab] = useState<AdminTab>('profissionais');
  const [editingProfessional, setEditingProfessional] =
    useState<Professional | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Professional | null>(null);
  const [importResult, setImportResult] =
    useState<SpreadsheetImportResult | null>(null);

  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(
    null,
  );
  const [isSigningInGoogle, setIsSigningInGoogle] = useState(false);
  const [googleAuthNotice, setGoogleAuthNotice] = useState<string | null>(null);

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isSelectionModalOpen, setIsSelectionModalOpen] = useState(false);
  const [shareState, setShareState] = useState<{
    isOpen: boolean;
    url: string;
    length: number;
    lastUpdatedAt: string;
    isRefreshing: boolean;
    includeLogo: boolean;
    logoIncluded: boolean;
    logoPreview: string;
    omittedLogoForSize: boolean;
    tooLarge: boolean;
  }>({
    isOpen: false,
    url: '',
    length: 0,
    lastUpdatedAt: '',
    isRefreshing: false,
    includeLogo: true,
    logoIncluded: false,
    logoPreview: '',
    omittedLogoForSize: false,
    tooLarge: false,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: ToastTone = 'success') => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({id: Date.now(), text, tone});
    const duration = tone === 'success' ? 3500 : 5500;
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, duration);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    const hadCatalogHash = hasCatalogHash();
    readCatalogFromHash().then((payload) => {
      if (!active) return;
      if (!payload) {
        if (hadCatalogHash) {
          showToast(
            'O link compartilhado parece incompleto ou corrompido. Peça um novo link atualizado ou importe o backup (.json).',
            'error',
          );
        }
        return;
      }
      setProfessionals(payload.professionals);
      setSettings((prev) => ({
        ...prev,
        brandName: payload.brandName,
        brandSubtitle: payload.brandSubtitle,
        mainWhatsapp: payload.mainWhatsapp,
        logo: payload.logo ?? prev.logo,
      }));
      setSelectedIds([]);
      showToast('Catálogo atualizado carregado a partir do link.', 'info');
    });
    return () => {
      active = false;
    };
  }, [showToast]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleAccessToken(token);
        setGoogleAuthNotice(null);
      },
      () => {
        setGoogleUser(null);
        setGoogleAccessToken(null);
      },
    );
    return unsubscribe;
  }, []);

  const handleGoogleSignIn = async (loginHint?: string) => {
    const previousEmail = googleUser?.email ?? null;
    const isSwitching = Boolean(previousEmail && googleAccessToken);
    setIsSigningInGoogle(true);
    setGoogleAuthNotice(null);
    try {
      const result = await googleSignIn({
        loginHint,
        forceSelectAccount: true,
      });
      if (result) {
        setGoogleUser(result.user);
        setGoogleAccessToken(result.accessToken);
        const nextEmail = result.user.email;
        if (isSwitching && nextEmail && nextEmail !== previousEmail) {
          showToast(`Conta alterada para ${nextEmail}!`);
        } else if (nextEmail) {
          showToast(`Conectado ao Google Drive (${nextEmail})!`);
        } else {
          showToast('Conectado ao Google Drive com sucesso!');
        }
      }
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error
          ? String((error as {code?: unknown}).code ?? '')
          : '';
      if (code === 'auth/popup-blocked') {
        const msg =
          'O navegador bloqueou a janela de login. Permita pop-ups para este site e tente novamente.';
        if (isSwitching) {
          showToast(msg, 'error');
        } else {
          setGoogleAuthNotice(msg);
        }
      } else if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        if (isSwitching) {
          showToast('Troca de conta cancelada.', 'info');
        } else {
          setGoogleAuthNotice('Login cancelado antes da conclusão.');
        }
      } else {
        const msg =
          'Não foi possível conectar ao Google Drive. Verifique se os pop-ups estão permitidos e tente novamente.';
        if (isSwitching) {
          showToast(msg, 'error');
        } else {
          setGoogleAuthNotice(msg);
        }
      }
    } finally {
      setIsSigningInGoogle(false);
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      await logoutGoogle();
      setGoogleUser(null);
      setGoogleAccessToken(null);
      setGoogleAuthNotice(null);
      showToast('Conta Google desconectada.', 'info');
    } catch {
      showToast('Não foi possível desconectar da conta Google.', 'error');
    }
  };

  const handleGoogleTokenExpired = useCallback(() => {
    clearAccessToken();
    setGoogleAccessToken(null);
    setGoogleAuthNotice(
      'Sua sessão do Google Drive expirou. Clique em conectar novamente para continuar.',
    );
  }, []);

  const handleLoadCatalogFromDrive = useCallback(
    (data: {
      brandName: string;
      brandSubtitle: string;
      mainWhatsapp: string;
      logo: string;
      professionals: Professional[];
    }) => {
      setProfessionals(data.professionals);
      setSettings((prev) => ({
        ...prev,
        brandName: data.brandName || prev.brandName,
        brandSubtitle: data.brandSubtitle || prev.brandSubtitle,
        mainWhatsapp: data.mainWhatsapp || prev.mainWhatsapp,
        logo: data.logo || prev.logo,
      }));
      setSelectedIds([]);
      setEditingProfessional(null);
    },
    [],
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.professionals,
        JSON.stringify(professionals),
      );
    } catch {
      showToast(
        'Espaço local insuficiente para salvar todas as alterações.',
        'error',
      );
    }
  }, [professionals, showToast]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      showToast(
        'Espaço local insuficiente para salvar a logo ou configurações.',
        'error',
      );
    }
  }, [settings, showToast]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.selected, JSON.stringify(selectedIds));
    } catch {
      // Ignore selection persistence failure
    }
  }, [selectedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.serviceRequest,
        JSON.stringify(serviceRequest),
      );
    } catch {
      // Ignore service request persistence failure
    }
  }, [serviceRequest]);

  useEffect(() => {
    document.title = `${settings.brandName} — ${settings.brandSubtitle || 'Catálogo de Prestadores de Serviços'}`;
  }, [settings.brandName, settings.brandSubtitle]);

  const categories = useMemo(() => {
    return Array.from(new Set(professionals.map((p) => p.category))).sort(
      (a, b) => a.localeCompare(b, 'pt-BR'),
    );
  }, [professionals]);

  useEffect(() => {
    if (categoryFilter && !categories.includes(categoryFilter)) {
      setCategoryFilter('');
    }
  }, [categories, categoryFilter]);

  const filteredProfessionals = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return professionals.filter((p) => {
      const matchesQuery =
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        (isAdmin &&
          (p.neighborhood.toLowerCase().includes(query) ||
            p.city.toLowerCase().includes(query)));
      const matchesCategory = !categoryFilter || p.category === categoryFilter;
      return matchesQuery && matchesCategory;
    });
  }, [professionals, searchQuery, categoryFilter, isAdmin]);

  const selectedProfessionals = useMemo(() => {
    return professionals.filter((p) => selectedIds.includes(p.id));
  }, [professionals, selectedIds]);

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSaveProfessional = (
    data: Omit<Professional, 'id'>,
    editingId: string | null,
  ) => {
    if (editingId) {
      setProfessionals((prev) =>
        prev.map((p) => (p.id === editingId ? {id: editingId, ...data} : p)),
      );
      setEditingProfessional(null);
      showToast('Profissional atualizado com sucesso.');
    } else {
      const newProf: Professional = {
        id: Date.now().toString(),
        ...data,
      };
      setProfessionals((prev) => [newProf, ...prev]);
      showToast('Profissional adicionado ao catálogo.');
    }
  };

  const handleEditProfessional = (professional: Professional) => {
    setEditingProfessional(professional);
    setAdminTab('profissionais');
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    setProfessionals((prev) => prev.filter((p) => p.id !== deleteTarget.id));
    setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
    if (editingProfessional?.id === deleteTarget.id) {
      setEditingProfessional(null);
    }
    setDeleteTarget(null);
    showToast('Profissional excluído do catálogo.');
  };

  const handleSaveSettings = (updates: Partial<BrandSettings>) => {
    setSettings((prev) => ({...prev, ...updates}));
    showToast('Marca e logo atualizadas!');
  };

  const handleChangePassword = (newPassword: string) => {
    setSettings((prev) => ({...prev, adminPassword: newPassword}));
    showToast('Senha de administrador alterada com sucesso!');
  };

  const handleExportCsv = () => {
    exportProfessionalsCsv(professionals);
    showToast('Arquivo CSV exportado com sucesso.');
  };

  const handleExportPdf = () => {
    try {
      exportCatalogPdf(settings, filteredProfessionals, categoryFilter);
      showToast('Catálogo em PDF baixado com sucesso!');
    } catch {
      showToast('Não foi possível gerar o PDF. Tente novamente.', 'error');
    }
  };

  const generateShareLink = async (
    includeLogo: boolean,
    notifyUpdated = false,
  ) => {
    setShareState((prev) => ({...prev, isRefreshing: true}));
    try {
      const result = await buildShareableCatalogUrl(settings, professionals, {
        includeLogo,
      });
      const updatedTime = new Intl.DateTimeFormat('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date());

      if (!result.tooLarge) {
        try {
          const hashIndex = result.url.indexOf('#');
          if (hashIndex !== -1) {
            window.history.replaceState(null, '', result.url.slice(hashIndex));
          }
        } catch {
          // Ignore history replacement restriction in sandboxed environments
        }
      }

      setShareState({
        isOpen: true,
        url: result.url,
        length: result.length,
        lastUpdatedAt: updatedTime,
        isRefreshing: false,
        includeLogo,
        logoIncluded: result.logoIncluded,
        logoPreview: result.logoPreview,
        omittedLogoForSize: result.omittedLogoForSize,
        tooLarge: result.tooLarge,
      });

      if (notifyUpdated) {
        showToast('Link atualizado com as informações mais recentes!');
      }
    } catch {
      setShareState((prev) => ({...prev, isRefreshing: false}));
      showToast('Não foi possível gerar o link compartilhável.', 'error');
    }
  };

  const handleOpenShareLink = () => {
    void generateShareLink(shareState.includeLogo, false);
  };

  const handleRefreshShareLink = () => {
    void generateShareLink(shareState.includeLogo, true);
  };

  const handleToggleIncludeLogo = (next: boolean) => {
    void generateShareLink(next, false);
  };

  const handleExportBackup = () => {
    try {
      exportCatalogBackupJson(settings, professionals);
      showToast('Backup completo (.json) baixado com sucesso!');
    } catch {
      showToast('Não foi possível exportar o backup.', 'error');
    }
  };

  const handleImportBackup = (rawJson: string) => {
    const parsed = parseCatalogBackupJson(rawJson);
    if (!parsed) {
      showToast('Arquivo de backup inválido ou corrompido.', 'error');
      return;
    }
    setProfessionals(parsed.professionals);
    setSettings((prev) => ({
      ...prev,
      ...parsed.settings,
      logo: parsed.settings.logo || prev.logo,
    }));
    setSelectedIds([]);
    setEditingProfessional(null);
    showToast('Backup restaurado com sucesso!');
  };

  const handleImportSpreadsheet = async (file: File) => {
    try {
      const result = await parseProfessionalsSpreadsheet(file);
      setImportResult(result);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Não foi possível ler a planilha.';
      showToast(message, 'error');
    }
  };

  const handleConfirmSpreadsheetImport = (
    mode: ImportMode,
    skipDuplicates: boolean,
  ) => {
    if (!importResult) return;

    if (mode === 'replace') {
      setProfessionals(importResult.professionals);
      setSelectedIds([]);
      setEditingProfessional(null);
      showToast(
        `${importResult.professionals.length} profissionais importados (lista substituída).`,
      );
      setImportResult(null);
      return;
    }

    const toKey = (p: Professional) =>
      `${p.name.trim().toLowerCase()}|${p.phone.replace(/\D/g, '')}`;

    const existingKeys = new Set(professionals.map(toKey));
    const additions = skipDuplicates
      ? importResult.professionals.filter((p) => {
          const key = toKey(p);
          if (existingKeys.has(key)) return false;
          existingKeys.add(key);
          return true;
        })
      : importResult.professionals;

    if (additions.length === 0) {
      showToast(
        'Todos os profissionais da planilha já estavam cadastrados.',
        'info',
      );
      setImportResult(null);
      return;
    }

    const ignoredCount = importResult.professionals.length - additions.length;
    setProfessionals((prev) => [...additions, ...prev]);
    setImportResult(null);
    showToast(
      ignoredCount > 0
        ? `${additions.length} cadastrados (${ignoredCount} duplicados ignorados).`
        : `${additions.length} profissionais cadastrados com sucesso!`,
    );
  };

  const handleDownloadTemplate = () => {
    downloadSpreadsheetTemplate();
    showToast('Planilha modelo (.xlsx) baixada!');
  };

  const handlePrint = () => {
    let insideIframe = false;
    try {
      insideIframe = window.self !== window.top;
    } catch {
      insideIframe = true;
    }

    if (insideIframe) {
      showToast(
        'A janela de visualização bloqueia a impressão direta. Use "Baixar PDF" ou abra o app publicado.',
        'info',
      );
      try {
        window.print();
      } catch {
        // Ignore blocked print calls inside sandboxed iframes
      }
      return;
    }

    window.print();
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setCategoryFilter('');
  };

  const hasActiveFilters = searchQuery.trim() !== '' || categoryFilter !== '';

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header
        brandName={settings.brandName}
        logo={settings.logo}
        selectedCount={selectedProfessionals.length}
        isAdmin={isAdmin}
        onOpenSelection={() => setIsSelectionModalOpen(true)}
        onOpenAdminLogin={() => setIsLoginModalOpen(true)}
        onLogoutAdmin={() => {
          setIsAdmin(false);
          setEditingProfessional(null);
          showToast('Sessão administrativa bloqueada.', 'info');
        }}
      />

      <main
        id="catalogo"
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8"
      >
        {/* Apresentação do Catálogo */}
        <section className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {settings.brandSubtitle || 'Catálogo de Prestadores de Serviços'}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Encontre profissionais de confiança, selecione os contatos e envie
              a lista diretamente pelo WhatsApp.
            </p>
          </div>
          <p className="text-xs font-medium text-slate-500 tabular-nums">
            {filteredProfessionals.length}{' '}
            {filteredProfessionals.length === 1
              ? 'profissional encontrado'
              : 'profissionais encontrados'}
          </p>
        </section>

        {/* Painel do Administrador */}
        {isAdmin && (
          <AdminPanel
            activeTab={adminTab}
            onTabChange={setAdminTab}
            editingProfessional={editingProfessional}
            settings={settings}
            professionals={professionals}
            googleUser={googleUser}
            googleAccessToken={googleAccessToken}
            isSigningInGoogle={isSigningInGoogle}
            googleAuthNotice={googleAuthNotice}
            onGoogleSignIn={handleGoogleSignIn}
            onGoogleSignOut={handleGoogleSignOut}
            onGoogleTokenExpired={handleGoogleTokenExpired}
            onLoadCatalogFromDrive={handleLoadCatalogFromDrive}
            onSaveProfessional={handleSaveProfessional}
            onCancelEdit={() => setEditingProfessional(null)}
            onSaveSettings={handleSaveSettings}
            onChangePassword={handleChangePassword}
            onExportCsv={handleExportCsv}
            onExportPdf={handleExportPdf}
            onOpenShareLink={handleOpenShareLink}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onImportSpreadsheet={handleImportSpreadsheet}
            onDownloadTemplate={handleDownloadTemplate}
            onPrint={handlePrint}
            onNotify={showToast}
            onNotifyError={(msg) => showToast(msg, 'error')}
          />
        )}

        {/* Busca e Filtro por Categoria */}
        <section className="no-print mb-6 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <label htmlFor="catalog-search" className="sr-only">
                Buscar profissionais
              </label>
              <input
                id="catalog-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isAdmin
                    ? 'Buscar por nome, serviço ou bairro...'
                    : 'Buscar por nome ou serviço...'
                }
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>

            <label htmlFor="category-filter" className="sr-only">
              Filtrar por categoria
            </label>
            <select
              id="category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20 sm:w-60"
            >
              <option value="">Todas as Categorias</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Grade de Profissionais */}
        {filteredProfessionals.length > 0 ? (
          <section className="print-grid grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredProfessionals.map((prof) => (
              <ProfessionalCard
                key={prof.id}
                professional={prof}
                isSelected={selectedIds.includes(prof.id)}
                isAdmin={isAdmin}
                onToggleSelect={handleToggleSelect}
                onEdit={handleEditProfessional}
                onRequestDelete={setDeleteTarget}
              />
            ))}
          </section>
        ) : (
          <section className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-600">
              Nenhum profissional encontrado com os filtros atuais.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                Limpar filtros
              </button>
            )}
          </section>
        )}
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        <p>
          &copy; {new Date().getFullYear()} {settings.brandName} — Todos os
          direitos reservados.
        </p>
      </footer>

      <AdminLoginModal
        isOpen={isLoginModalOpen}
        expectedPassword={settings.adminPassword}
        onClose={() => setIsLoginModalOpen(false)}
        onSuccess={() => {
          setIsAdmin(true);
          setIsLoginModalOpen(false);
          showToast('Acesso administrativo liberado.');
        }}
      />

      <SelectionModal
        isOpen={isSelectionModalOpen}
        isAdmin={isAdmin}
        brandName={settings.brandName}
        mainWhatsapp={settings.mainWhatsapp}
        selectedProfessionals={selectedProfessionals}
        serviceRequest={serviceRequest}
        onChangeServiceRequest={setServiceRequest}
        onClose={() => setIsSelectionModalOpen(false)}
        onRemove={handleToggleSelect}
        onClear={() => {
          setSelectedIds([]);
          setServiceRequest(EMPTY_SERVICE_REQUEST);
          showToast('Lista e descrição do serviço limpas.', 'info');
        }}
        onCopied={() => showToast('Pedido copiado para a área de transferência.')}
        onCopyFailed={() =>
          showToast('Não foi possível copiar o pedido automaticamente.', 'error')
        }
      />

      <ShareLinkModal
        isOpen={shareState.isOpen}
        shareUrl={shareState.url}
        urlLength={shareState.length}
        lastUpdatedAt={shareState.lastUpdatedAt}
        isRefreshing={shareState.isRefreshing}
        hasLogo={Boolean(settings.logo)}
        includeLogo={shareState.includeLogo}
        logoIncluded={shareState.logoIncluded}
        logoPreview={shareState.logoPreview}
        omittedLogoForSize={shareState.omittedLogoForSize}
        tooLarge={shareState.tooLarge}
        onRefreshLink={handleRefreshShareLink}
        onToggleIncludeLogo={handleToggleIncludeLogo}
        onClose={() => setShareState((prev) => ({...prev, isOpen: false}))}
        onExportBackup={handleExportBackup}
        onCopySuccess={() =>
          showToast('Link com as atualizações copiado!')
        }
        onCopyError={() =>
          showToast(
            'Não foi possível copiar automaticamente. Selecione e copie o link.',
            'error',
          )
        }
      />

      <ImportPreviewModal
        result={importResult}
        existingCount={professionals.length}
        onConfirm={handleConfirmSpreadsheetImport}
        onCancel={() => setImportResult(null)}
      />

      <ConfirmModal
        isOpen={deleteTarget !== null}
        title="Excluir profissional"
        description={
          deleteTarget
            ? `Tem certeza que deseja excluir ${deleteTarget.name} do catálogo? Essa ação não pode ser desfeita.`
            : ''
        }
        confirmLabel="Excluir"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
