import type {User} from 'firebase/auth';
import {Download, FileDown, FileSpreadsheet, FolderInput, Link2, Printer, Upload, X} from 'lucide-react';
import {type ChangeEvent, type FormEvent, useEffect, useRef, useState} from 'react';
import {sanitizeDigits} from '../constants';
import {compressImageFile} from '../utils/imageCompress';
import type {
  AdminTab,
  Availability,
  BrandSettings,
  Professional,
} from '../types';
import {GoogleDriveSection} from './GoogleDriveSection';

interface AdminPanelProps {
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  editingProfessional: Professional | null;
  settings: BrandSettings;
  professionals: Professional[];
  googleUser: User | null;
  googleAccessToken: string | null;
  isSigningInGoogle: boolean;
  googleAuthNotice: string | null;
  onGoogleSignIn: (loginHint?: string) => void;
  onGoogleSignOut: () => void;
  onGoogleTokenExpired: () => void;
  onLoadCatalogFromDrive: (data: {
    brandName: string;
    brandSubtitle: string;
    mainWhatsapp: string;
    logo: string;
    professionals: Professional[];
  }) => void;
  onSaveProfessional: (
    data: Omit<Professional, 'id'>,
    editingId: string | null,
  ) => void;
  onCancelEdit: () => void;
  onSaveSettings: (updates: Partial<BrandSettings>) => void;
  onChangePassword: (newPassword: string) => void;
  onExportCsv: () => void;
  onExportPdf: () => void;
  onOpenShareLink: () => void;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => void;
  onImportSpreadsheet: (file: File) => void;
  onDownloadTemplate: () => void;
  onPrint: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
  onNotifyError: (message: string) => void;
}

interface FormDraft {
  name: string;
  category: string;
  phone: string;
  neighborhood: string;
  city: string;
  state: string;
  availability: Availability;
  description: string;
  photo: string;
}

const EMPTY_DRAFT: FormDraft = {
  name: '',
  category: '',
  phone: '',
  neighborhood: '',
  city: '',
  state: '',
  availability: 'Disponível',
  description: '',
  photo: '',
};

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20';

export function AdminPanel({
  activeTab,
  onTabChange,
  editingProfessional,
  settings,
  professionals,
  googleUser,
  googleAccessToken,
  isSigningInGoogle,
  googleAuthNotice,
  onGoogleSignIn,
  onGoogleSignOut,
  onGoogleTokenExpired,
  onLoadCatalogFromDrive,
  onSaveProfessional,
  onCancelEdit,
  onSaveSettings,
  onChangePassword,
  onExportCsv,
  onExportPdf,
  onOpenShareLink,
  onExportBackup,
  onImportBackup,
  onImportSpreadsheet,
  onDownloadTemplate,
  onPrint,
  onNotify,
  onNotifyError,
}: AdminPanelProps) {
  const [draft, setDraft] = useState<FormDraft>(EMPTY_DRAFT);
  const [brandName, setBrandName] = useState(settings.brandName);
  const [brandSubtitle, setBrandSubtitle] = useState(settings.brandSubtitle);
  const [mainWhatsapp, setMainWhatsapp] = useState(settings.mainWhatsapp);
  const [logoPreview, setLogoPreview] = useState(settings.logo);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const photoInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const spreadsheetInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingProfessional) {
      setDraft({
        name: editingProfessional.name,
        category: editingProfessional.category,
        phone: editingProfessional.phone,
        neighborhood: editingProfessional.neighborhood,
        city: editingProfessional.city,
        state: editingProfessional.state,
        availability: editingProfessional.availability,
        description: editingProfessional.description,
        photo: editingProfessional.photo,
      });
    } else {
      setDraft(EMPTY_DRAFT);
    }
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
  }, [editingProfessional]);

  useEffect(() => {
    setBrandName(settings.brandName);
    setBrandSubtitle(settings.brandSubtitle);
    setMainWhatsapp(settings.mainWhatsapp);
    setLogoPreview(settings.logo);
  }, [settings]);

  const handleImageUpload = async (
    event: ChangeEvent<HTMLInputElement>,
    options: {maxDimension: number; format: 'image/png' | 'image/jpeg'; quality?: number},
    onLoad: (dataUrl: string) => void,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, options);
      onLoad(dataUrl);
    } catch {
      onNotifyError('Não foi possível processar a imagem selecionada.');
    }
  };

  const handleSubmitProfessional = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSaveProfessional(
      {
        name: draft.name.trim(),
        category: draft.category.trim(),
        phone: draft.phone.trim(),
        neighborhood: draft.neighborhood.trim(),
        city: draft.city.trim(),
        state: draft.state.trim().toUpperCase(),
        availability: draft.availability,
        description: draft.description.trim(),
        photo: draft.photo,
      },
      editingProfessional ? editingProfessional.id : null,
    );
    setDraft(EMPTY_DRAFT);
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
  };

  const handleResetProfessionalForm = () => {
    setDraft(EMPTY_DRAFT);
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
    onCancelEdit();
  };

  const handleSubmitBrand = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSaveSettings({
      brandName: brandName.trim() || 'Catálogo',
      brandSubtitle: brandSubtitle.trim(),
      mainWhatsapp: sanitizeDigits(mainWhatsapp),
      logo: logoPreview,
    });
    if (logoInputRef.current) {
      logoInputRef.current.value = '';
    }
  };

  const handleSubmitPassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newPassword.length < 4) {
      onNotifyError('A nova senha deve ter pelo menos 4 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      onNotifyError('As senhas não coincidem.');
      return;
    }
    onChangePassword(newPassword);
    setNewPassword('');
    setConfirmPassword('');
  };

  return (
    <section className="no-print mb-8 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-4">
          <h2 className="text-sm font-bold text-slate-900">
            Painel do Administrador
          </h2>
          <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            <button
              type="button"
              onClick={() => onTabChange('profissionais')}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'profissionais'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Cadastrar / Gerenciar
            </button>
            <button
              type="button"
              onClick={() => onTabChange('marca')}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'marca'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Marca, Logo &amp; Senha
            </button>
            <button
              type="button"
              onClick={() => onTabChange('drive')}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === 'drive'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Google Drive
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenShareLink}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Atualizar Link</span>
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Exportar CSV</span>
          </button>
          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            <FileDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Baixar PDF</span>
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-600"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {activeTab === 'profissionais' ? (
        <div className="p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-slate-900">
              {editingProfessional
                ? `Editar Profissional: ${editingProfessional.name}`
                : 'Adicionar Novo Profissional'}
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onDownloadTemplate}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Baixar Modelo</span>
              </button>
              <button
                type="button"
                onClick={() => spreadsheetInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <FileSpreadsheet
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>Importar Planilha</span>
              </button>
              <input
                ref={spreadsheetInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportSpreadsheet(file);
                  }
                  if (spreadsheetInputRef.current) {
                    spreadsheetInputRef.current.value = '';
                  }
                }}
              />
            </div>
          </div>

          <form
            onSubmit={handleSubmitProfessional}
            className="grid grid-cols-1 gap-4 md:grid-cols-3"
          >
            <div>
              <label
                htmlFor="prof-name"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Nome Completo *
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={draft.name}
                onChange={(e) => setDraft({...draft, name: e.target.value})}
                placeholder="Ex: João Silva"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="prof-category"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Categoria / Área *
              </label>
              <input
                id="prof-category"
                type="text"
                required
                value={draft.category}
                onChange={(e) => setDraft({...draft, category: e.target.value})}
                placeholder="Ex: Eletricista, TI, RH..."
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="prof-phone"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                WhatsApp / Telefone *
              </label>
              <input
                id="prof-phone"
                type="text"
                required
                value={draft.phone}
                onChange={(e) => setDraft({...draft, phone: e.target.value})}
                placeholder="Ex: (21) 99999-9999"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="prof-neighborhood"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Bairro *
              </label>
              <input
                id="prof-neighborhood"
                type="text"
                required
                value={draft.neighborhood}
                onChange={(e) =>
                  setDraft({...draft, neighborhood: e.target.value})
                }
                placeholder="Ex: Centro"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="prof-city"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Cidade *
              </label>
              <input
                id="prof-city"
                type="text"
                required
                value={draft.city}
                onChange={(e) => setDraft({...draft, city: e.target.value})}
                placeholder="Ex: Cachoeiras de Macacu"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="prof-state"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Estado (UF) *
              </label>
              <input
                id="prof-state"
                type="text"
                required
                maxLength={2}
                value={draft.state}
                onChange={(e) =>
                  setDraft({...draft, state: e.target.value.toUpperCase()})
                }
                placeholder="Ex: RJ"
                className={`${INPUT_CLASS} uppercase`}
              />
            </div>

            <div>
              <label
                htmlFor="prof-availability"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Disponibilidade
              </label>
              <select
                id="prof-availability"
                value={draft.availability}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    availability: e.target.value as Availability,
                  })
                }
                className={INPUT_CLASS}
              >
                <option value="Disponível">Disponível</option>
                <option value="Sob Consulta">Sob Consulta</option>
                <option value="Indisponível">Indisponível</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="prof-photo"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Foto do Profissional (Opcional)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={photoInputRef}
                  id="prof-photo"
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleImageUpload(
                      e,
                      {maxDimension: 360, format: 'image/jpeg', quality: 0.8},
                      (photo) => setDraft({...draft, photo}),
                    )
                  }
                  className="max-w-full flex-1 text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-sky-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-sky-800 hover:file:bg-sky-100"
                />
                {draft.photo && (
                  <div className="flex items-center gap-2">
                    <img
                      src={draft.photo}
                      alt="Prévia"
                      className="h-9 w-9 rounded-full border border-slate-200 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setDraft({...draft, photo: ''});
                        if (photoInputRef.current) {
                          photoInputRef.current.value = '';
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Remover
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="prof-desc"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Descrição dos Serviços / Especialidades *
              </label>
              <textarea
                id="prof-desc"
                required
                rows={2}
                value={draft.description}
                onChange={(e) =>
                  setDraft({...draft, description: e.target.value})
                }
                placeholder="Descreva os principais serviços prestados..."
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 md:col-span-3">
              <button
                type="submit"
                className="whitespace-nowrap rounded-lg bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
              >
                {editingProfessional
                  ? 'Atualizar Profissional'
                  : 'Salvar Profissional'}
              </button>
              <button
                type="button"
                onClick={handleResetProfessionalForm}
                className="whitespace-nowrap rounded-lg bg-slate-100 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200"
              >
                {editingProfessional ? 'Cancelar Edição' : 'Limpar'}
              </button>
            </div>
          </form>
        </div>
      ) : activeTab === 'marca' ? (
        <div className="grid grid-cols-1 gap-8 p-5 sm:p-6 md:grid-cols-2">
          <form onSubmit={handleSubmitBrand} className="space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Configurações da Marca
            </h3>

            <div>
              <label
                htmlFor="setting-brand-name"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Nome da Empresa / Catálogo
              </label>
              <input
                id="setting-brand-name"
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="setting-brand-subtitle"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Subtítulo
              </label>
              <input
                id="setting-brand-subtitle"
                type="text"
                value={brandSubtitle}
                onChange={(e) => setBrandSubtitle(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="setting-whatsapp"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                WhatsApp Principal (para receber pedidos)
              </label>
              <input
                id="setting-whatsapp"
                type="text"
                value={mainWhatsapp}
                onChange={(e) => setMainWhatsapp(e.target.value)}
                placeholder="Ex: 5521999992267"
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>

            <div>
              <label
                htmlFor="setting-logo"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Enviar Nova Logo
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={logoInputRef}
                  id="setting-logo"
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleImageUpload(
                      e,
                      {maxDimension: 160, format: 'image/png'},
                      (logo) => setLogoPreview(logo),
                    )
                  }
                  className="max-w-full flex-1 text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-sky-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-sky-800 hover:file:bg-sky-100"
                />
                {logoPreview && (
                  <div className="flex items-center gap-2">
                    <img
                      src={logoPreview}
                      alt="Prévia da logo"
                      className="h-9 w-9 rounded-lg border border-slate-200 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setLogoPreview('');
                        if (logoInputRef.current) {
                          logoInputRef.current.value = '';
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Remover
                    </button>
                  </div>
                )}
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Salvar Marca e Logo</span>
            </button>
          </form>

          <form
            onSubmit={handleSubmitPassword}
            className="space-y-4 border-t border-slate-200 pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-8"
          >
            <h3 className="text-base font-bold text-slate-900">
              Alterar Senha do Administrador
            </h3>

            <div>
              <label
                htmlFor="new-admin-pass"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Nova Senha
              </label>
              <input
                id="new-admin-pass"
                type="password"
                required
                minLength={4}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mínimo 4 caracteres"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label
                htmlFor="confirm-admin-pass"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Confirmar Nova Senha
              </label>
              <input
                id="confirm-admin-pass"
                type="password"
                required
                minLength={4}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repita a senha"
                className={INPUT_CLASS}
              />
            </div>

            <button
              type="submit"
              className="whitespace-nowrap rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-600"
            >
              Atualizar Senha
            </button>

            <div className="border-t border-slate-200 pt-5">
              <h3 className="text-base font-bold text-slate-900">
                Backup Completo (Arquivo)
              </h3>
              <p className="mt-1 mb-3 text-xs leading-relaxed text-slate-500">
                Salve ou restaure todos os profissionais, fotos, marca e logo em
                um arquivo JSON para levar suas atualizações para outro
                dispositivo.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onExportBackup}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Baixar Backup (.json)</span>
                </button>
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100"
                >
                  <FolderInput className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Importar Backup (.json)</span>
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        onImportBackup(reader.result);
                      }
                      if (backupInputRef.current) {
                        backupInputRef.current.value = '';
                      }
                    };
                    reader.onerror = () => {
                      onNotifyError('Não foi possível ler o arquivo de backup.');
                    };
                    reader.readAsText(file);
                  }}
                />
              </div>
            </div>
          </form>
        </div>
      ) : (
        <GoogleDriveSection
          user={googleUser}
          accessToken={googleAccessToken}
          isSigningIn={isSigningInGoogle}
          authNotice={googleAuthNotice}
          settings={settings}
          professionals={professionals}
          onSignIn={onGoogleSignIn}
          onSignOut={onGoogleSignOut}
          onTokenExpired={onGoogleTokenExpired}
          onLoadCatalogData={onLoadCatalogFromDrive}
          onNotify={onNotify}
        />
      )}
    </section>
  );
}
