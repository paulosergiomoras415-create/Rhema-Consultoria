import type {
  BrandSettings,
  Professional,
  ServiceRequestDetails,
} from './types';

export const STORAGE_KEYS = {
  professionals: 'catalogo_profissionais',
  settings: 'catalogo_settings',
  selected: 'catalogo_selected',
  serviceRequest: 'catalogo_service_request',
} as const;

export const DEFAULT_PROFESSIONALS: Professional[] = [
  {
    id: '1',
    name: 'Carlos Eduardo',
    category: 'Manutenção de TI',
    phone: '(21) 99999-2267',
    neighborhood: 'Centro',
    city: 'Cachoeiras de Macacu',
    state: 'RJ',
    availability: 'Disponível',
    description:
      'Formatação completa, upgrade de peças e limpeza interna preventiva de notebooks e computadores.',
    photo: '',
  },
  {
    id: '2',
    name: 'Ana Paula Martins',
    category: 'Consultoria de RH',
    phone: '(21) 98888-1122',
    neighborhood: 'Bela Vista',
    city: 'Cachoeiras de Macacu',
    state: 'RJ',
    availability: 'Disponível',
    description:
      'Recrutamento e seleção, treinamento corporativo e estruturação de cargos e salários.',
    photo: '',
  },
  {
    id: '3',
    name: 'Marcos Oliveira',
    category: 'Elétrica Residencial',
    phone: '(21) 97777-3344',
    neighborhood: 'Campo do Prado',
    city: 'Cachoeiras de Macacu',
    state: 'RJ',
    availability: 'Sob Consulta',
    description:
      'Instalações elétricas, manutenção de quadros de energia, tomadas e iluminação LED.',
    photo: '',
  },
];

export const DEFAULT_SETTINGS: BrandSettings = {
  brandName: 'Rhema Consultoria',
  brandSubtitle: 'Catálogo de Prestadores de Serviços',
  mainWhatsapp: '5521999992267',
  logo: '',
  adminPassword: 'admin123',
};

export function getBrandInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'PS';
  return parts
    .map((word) => word[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();
}

export function getPersonInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'PR';
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function sanitizeDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export const MASKED_PHONE = '*******';
export const MASKED_ADDRESS = '*******';

export function buildWhatsAppMessage(
  brandName: string,
  items: Professional[],
  includePrivate = false,
  details?: ServiceRequestDetails,
): string {
  const parts: string[] = [];

  if (items.length > 0) {
    const header = `Olá! Tenho interesse nos seguintes profissionais do catálogo *${brandName}*:`;
    const lines = items.map((p, idx) => {
      const contact = includePrivate ? p.phone : MASKED_PHONE;
      const location = includePrivate
        ? `${p.neighborhood}, ${p.city}/${p.state}`
        : MASKED_ADDRESS;
      return `${idx + 1}. *${p.name}* (${p.category})\n   Tel: ${contact}\n   Local: ${location}`;
    });
    parts.push(`${header}\n\n${lines.join('\n\n')}`);
  } else {
    parts.push(
      `Olá! Gostaria de solicitar um serviço pelo catálogo *${brandName}*.`,
    );
  }

  const trimmedDescription = details?.description?.trim() ?? '';
  const extraLines: string[] = [];
  if (details?.locationType) {
    extraLines.push(`*Local do atendimento:* ${details.locationType}`);
  }
  if (trimmedDescription) {
    extraLines.push(`*Serviço desejado:* ${trimmedDescription}`);
  }

  if (extraLines.length > 0) {
    parts.push(extraLines.join('\n'));
  }

  return parts.join('\n\n');
}

export function buildWhatsAppUrl(
  mainWhatsapp: string,
  brandName: string,
  items: Professional[],
  includePrivate = false,
  details?: ServiceRequestDetails,
): string {
  const phone = sanitizeDigits(mainWhatsapp) || '5521999992267';
  const message = buildWhatsAppMessage(brandName, items, includePrivate, details);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

function escapeCsvField(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function buildProfessionalsCsvContent(
  professionals: Professional[],
): string {
  const header =
    'Nome;Categoria;Telefone;Bairro;Cidade;Estado;Disponibilidade;Descricao';
  const rows = professionals.map((p) =>
    [
      p.name,
      p.category,
      p.phone,
      p.neighborhood,
      p.city,
      p.state,
      p.availability,
      p.description,
    ]
      .map(escapeCsvField)
      .join(';'),
  );
  return `${header}\n${rows.join('\n')}`;
}

export function exportProfessionalsCsv(professionals: Professional[]): void {
  const csv = buildProfessionalsCsvContent(professionals);
  const blob = new Blob([`\uFEFF${csv}`], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'catalogo_profissionais.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
