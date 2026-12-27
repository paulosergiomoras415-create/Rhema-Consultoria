import type {BrandSettings, Professional} from '../types';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3/files';

export const DRIVE_CATALOG_FILENAME = 'rhema_catalogo_dados.json';
export const DRIVE_CSV_FILENAME = 'catalogo_profissionais.csv';

export interface DriveFileSummary {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
}

export interface DriveCatalogPayload {
  v: 1;
  savedAt: string;
  brandName: string;
  brandSubtitle: string;
  mainWhatsapp: string;
  logo: string;
  professionals: Professional[];
}

export class DriveApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
  }
}

async function handleDriveResponse(response: Response): Promise<Response> {
  if (response.ok) return response;

  if (response.status === 401) {
    throw new DriveApiError(
      'Sua sessão do Google Drive expirou. Conecte novamente para continuar.',
      401,
    );
  }

  let detail = '';
  try {
    const json = (await response.json()) as {
      error?: {message?: string};
    };
    if (json?.error?.message) {
      detail = ` (${json.error.message})`;
    }
  } catch {
    // Ignore non-JSON error body
  }

  throw new DriveApiError(
    `Falha ao comunicar com o Google Drive${detail}.`,
    response.status,
  );
}

function buildMultipartBody(
  metadata: Record<string, unknown>,
  content: string,
  mimeType: string,
): {boundary: string; body: string} {
  const boundary = `-------rhema_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${mimeType}; charset=UTF-8`,
    '',
    content,
    `--${boundary}--`,
    '',
  ].join('\r\n');
  return {boundary, body};
}

export function buildDriveCatalogPayload(
  settings: BrandSettings,
  professionals: Professional[],
): DriveCatalogPayload {
  // Never store admin password inside Google Drive JSON files
  return {
    v: 1,
    savedAt: new Date().toISOString(),
    brandName: settings.brandName,
    brandSubtitle: settings.brandSubtitle,
    mainWhatsapp: settings.mainWhatsapp,
    logo: settings.logo,
    professionals,
  };
}

export async function listDriveCatalogFiles(
  accessToken: string,
): Promise<DriveFileSummary[]> {
  const query = encodeURIComponent(
    "trashed = false and (mimeType = 'application/json' or mimeType = 'text/csv')",
  );
  const fields = encodeURIComponent(
    'files(id,name,mimeType,modifiedTime,size,webViewLink)',
  );
  const url = `${DRIVE_API_BASE}?q=${query}&fields=${fields}&orderBy=modifiedTime desc&pageSize=30`;

  const response = await handleDriveResponse(
    await fetch(url, {
      headers: {Authorization: `Bearer ${accessToken}`},
    }),
  );

  const data = (await response.json()) as {files?: DriveFileSummary[]};
  return Array.isArray(data.files) ? data.files : [];
}

export async function createDriveJsonFile(
  accessToken: string,
  filename: string,
  payload: DriveCatalogPayload,
): Promise<DriveFileSummary> {
  const {boundary, body} = buildMultipartBody(
    {name: filename, mimeType: 'application/json'},
    JSON.stringify(payload, null, 2),
    'application/json',
  );

  const response = await handleDriveResponse(
    await fetch(
      `${DRIVE_UPLOAD_BASE}?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      },
    ),
  );

  return (await response.json()) as DriveFileSummary;
}

export async function updateDriveJsonFile(
  accessToken: string,
  fileId: string,
  filename: string,
  payload: DriveCatalogPayload,
): Promise<DriveFileSummary> {
  const {boundary, body} = buildMultipartBody(
    {name: filename, mimeType: 'application/json'},
    JSON.stringify(payload, null, 2),
    'application/json',
  );

  const response = await handleDriveResponse(
    await fetch(
      `${DRIVE_UPLOAD_BASE}/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      },
    ),
  );

  return (await response.json()) as DriveFileSummary;
}

export async function downloadDriveJsonFile(
  accessToken: string,
  fileId: string,
): Promise<string> {
  const response = await handleDriveResponse(
    await fetch(
      `${DRIVE_API_BASE}/${encodeURIComponent(fileId)}?alt=media`,
      {
        headers: {Authorization: `Bearer ${accessToken}`},
      },
    ),
  );
  return response.text();
}

export async function uploadDriveCsvFile(
  accessToken: string,
  filename: string,
  csvContent: string,
): Promise<DriveFileSummary> {
  const {boundary, body} = buildMultipartBody(
    {name: filename, mimeType: 'text/csv'},
    `\uFEFF${csvContent}`,
    'text/csv',
  );

  const response = await handleDriveResponse(
    await fetch(
      `${DRIVE_UPLOAD_BASE}?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      },
    ),
  );

  return (await response.json()) as DriveFileSummary;
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string,
): Promise<void> {
  await handleDriveResponse(
    await fetch(`${DRIVE_API_BASE}/${encodeURIComponent(fileId)}`, {
      method: 'DELETE',
      headers: {Authorization: `Bearer ${accessToken}`},
    }),
  );
}
