import * as XLSX from 'xlsx';
import type {Availability, Professional} from '../types';

const MAX_IMPORT_ROWS = 500;

export interface SpreadsheetImportResult {
  fileName: string;
  professionals: Professional[];
  skippedRows: number;
  missingColumns: string[];
}

type FieldKey = Exclude<keyof Professional, 'id' | 'photo'>;

const HEADER_ALIASES: Record<FieldKey, readonly string[]> = {
  name: ['nome', 'nome completo', 'profissional', 'prestador', 'name'],
  category: [
    'categoria',
    'area',
    'categoria / area',
    'area / categoria',
    'especialidade',
    'servico',
    'ramo',
    'profissao',
    'category',
  ],
  phone: [
    'telefone',
    'whatsapp',
    'whatsapp / telefone',
    'telefone / whatsapp',
    'celular',
    'contato',
    'fone',
    'tel',
    'phone',
  ],
  neighborhood: ['bairro', 'neighborhood'],
  city: ['cidade', 'municipio', 'city'],
  state: ['estado', 'uf', 'estado (uf)', 'state'],
  availability: ['disponibilidade', 'status', 'situacao', 'availability'],
  description: [
    'descricao',
    'descricao dos servicos',
    'descricao dos servicos / especialidades',
    'especialidades',
    'servicos',
    'detalhes',
    'sobre',
    'observacoes',
    'description',
  ],
};

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function matchFieldKey(header: string): FieldKey | null {
  const normalized = normalizeText(header);
  if (!normalized) return null;

  for (const [key, aliases] of Object.entries(HEADER_ALIASES) as Array<
    [FieldKey, readonly string[]]
  >) {
    if (aliases.includes(normalized)) {
      return key;
    }
  }

  for (const [key, aliases] of Object.entries(HEADER_ALIASES) as Array<
    [FieldKey, readonly string[]]
  >) {
    if (aliases.some((alias) => normalized.includes(alias))) {
      return key;
    }
  }

  return null;
}

function normalizeAvailability(raw: string): Availability {
  const norm = normalizeText(raw);
  if (norm.includes('consulta') || norm.includes('agend')) {
    return 'Sob Consulta';
  }
  if (norm.includes('indisp') || norm.includes('ocup') || norm.includes('nao')) {
    return 'Indisponível';
  }
  return 'Disponível';
}

function detectDelimiter(firstLine: string): string {
  const candidates = [';', ',', '\t'];
  let best = ';';
  let bestCount = -1;
  for (const delimiter of candidates) {
    const count = firstLine.split(delimiter).length - 1;
    if (count > bestCount) {
      bestCount = count;
      best = delimiter;
    }
  }
  return best;
}

function parseDelimitedText(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const firstLine = cleaned.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = detectDelimiter(firstLine);

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

function decodeCsvBuffer(buffer: ArrayBuffer): string {
  const utf8 = new TextDecoder('utf-8').decode(buffer);
  if (utf8.includes('\uFFFD')) {
    try {
      return new TextDecoder('iso-8859-1').decode(buffer);
    } catch {
      return utf8;
    }
  }
  return utf8;
}

export async function parseProfessionalsSpreadsheet(
  file: File,
): Promise<SpreadsheetImportResult> {
  const buffer = await file.arrayBuffer();
  const lowerName = file.name.toLowerCase();

  let rawRows: string[][];
  if (lowerName.endsWith('.csv') || lowerName.endsWith('.txt')) {
    const text = decodeCsvBuffer(buffer);
    rawRows = parseDelimitedText(text);
  } else {
    const workbook = XLSX.read(buffer, {type: 'array'});
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error('A planilha está vazia.');
    }
    const sheet = workbook.Sheets[firstSheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      blankrows: false,
    });
    rawRows = matrix.map((r) =>
      Array.isArray(r) ? r.map((v) => String(v ?? '')) : [],
    );
  }

  const nonEmptyRows = rawRows.filter((row) =>
    row.some((cell) => String(cell).trim() !== ''),
  );
  if (nonEmptyRows.length === 0) {
    throw new Error('Nenhum dado encontrado na planilha.');
  }

  const headerRow = nonEmptyRows[0];
  const columnMap = new Map<number, FieldKey>();
  const usedFields = new Set<FieldKey>();

  headerRow.forEach((cell, colIndex) => {
    const matched = matchFieldKey(cell);
    if (matched && !usedFields.has(matched)) {
      columnMap.set(colIndex, matched);
      usedFields.add(matched);
    }
  });

  const missingColumns: string[] = [];
  if (!usedFields.has('name')) missingColumns.push('Nome');
  if (!usedFields.has('category')) missingColumns.push('Categoria');

  if (columnMap.size === 0 || !usedFields.has('name')) {
    throw new Error(
      'Não foi possível identificar a coluna "Nome". Baixe o modelo de planilha para ver o formato esperado.',
    );
  }

  const dataRows = nonEmptyRows.slice(1, MAX_IMPORT_ROWS + 1);
  const professionals: Professional[] = [];
  let skippedRows = 0;
  const stamp = Date.now();

  dataRows.forEach((row, idx) => {
    const record: Record<FieldKey, string> = {
      name: '',
      category: '',
      phone: '',
      neighborhood: '',
      city: '',
      state: '',
      availability: '',
      description: '',
    };

    columnMap.forEach((fieldKey, colIndex) => {
      record[fieldKey] = String(row[colIndex] ?? '').trim();
    });

    if (!record.name) {
      skippedRows += 1;
      return;
    }

    professionals.push({
      id: `imp-${stamp}-${idx}`,
      name: record.name.slice(0, 140),
      category: (record.category || 'Geral').slice(0, 100),
      phone: record.phone.slice(0, 40),
      neighborhood: record.neighborhood.slice(0, 100),
      city: record.city.slice(0, 100),
      state: record.state.slice(0, 2).toUpperCase(),
      availability: normalizeAvailability(record.availability),
      description: (
        record.description || 'Serviços sob consulta.'
      ).slice(0, 1000),
      photo: '',
    });
  });

  if (professionals.length === 0) {
    throw new Error('Nenhum profissional válido foi encontrado nas linhas da planilha.');
  }

  return {
    fileName: file.name,
    professionals,
    skippedRows,
    missingColumns,
  };
}

export function downloadSpreadsheetTemplate(): void {
  const rows = [
    [
      'Nome',
      'Categoria',
      'Telefone',
      'Bairro',
      'Cidade',
      'Estado',
      'Disponibilidade',
      'Descricao',
    ],
    [
      'Maria Souza',
      'Eletricista',
      '(21) 99999-0000',
      'Centro',
      'Cachoeiras de Macacu',
      'RJ',
      'Disponível',
      'Instalações elétricas residenciais e comerciais, quadros e iluminação.',
    ],
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet['!cols'] = [
    {wch: 24},
    {wch: 18},
    {wch: 18},
    {wch: 16},
    {wch: 24},
    {wch: 8},
    {wch: 16},
    {wch: 48},
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Profissionais');
  XLSX.writeFile(workbook, 'modelo_profissionais.xlsx');
}
