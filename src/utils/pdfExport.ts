import {jsPDF} from 'jspdf';
import {getBrandInitials, getPersonInitials} from '../constants';
import type {Availability, BrandSettings, Professional} from '../types';

function detectImageFormat(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' | null {
  if (dataUrl.startsWith('data:image/png')) return 'PNG';
  if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
    return 'JPEG';
  }
  if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
  return null;
}

const AVAILABILITY_RGB: Record<Availability, [number, number, number]> = {
  Disponível: [4, 120, 87],
  'Sob Consulta': [180, 83, 9],
  Indisponível: [190, 18, 60],
};

function sanitizeFilename(value: string): string {
  const cleaned = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'catalogo_profissionais';
}

export function exportCatalogPdf(
  settings: BrandSettings,
  professionals: Professional[],
  activeCategory?: string,
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const headerBottomY = 34;
  const footerReserved = 14;
  const contentWidth = pageWidth - marginX * 2;
  const colGap = 6;
  const cardWidth = (contentWidth - colGap) / 2;

  const generatedAt = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date());

  const drawHeader = () => {
    // Logo or brand monogram box
    const logoFormat = settings.logo ? detectImageFormat(settings.logo) : null;
    let logoDrawn = false;
    if (settings.logo && logoFormat) {
      try {
        doc.addImage(settings.logo, logoFormat, marginX, 12, 13, 13);
        logoDrawn = true;
      } catch {
        logoDrawn = false;
      }
    }

    if (!logoDrawn) {
      doc.setFillColor(224, 242, 254);
      doc.setDrawColor(186, 230, 253);
      doc.roundedRect(marginX, 12, 13, 13, 2.5, 2.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(3, 105, 161);
      doc.text(getBrandInitials(settings.brandName), marginX + 6.5, 19.7, {
        align: 'center',
      });
    }

    // Title & subtitle
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(15, 23, 42);
    doc.text(settings.brandName || 'Catálogo', marginX + 17, 17.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      settings.brandSubtitle || 'Catálogo de Prestadores de Serviços',
      marginX + 17,
      23,
    );

    // Right metadata
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`Gerado em ${generatedAt}`, pageWidth - marginX, 16.5, {
      align: 'right',
    });
    const countLabel = `${professionals.length} ${
      professionals.length === 1 ? 'profissional' : 'profissionais'
    }${activeCategory ? ` · ${activeCategory}` : ''}`;
    doc.text(countLabel, pageWidth - marginX, 21.5, {align: 'right'});

    // Hairline divider
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(marginX, 29, pageWidth - marginX, 29);
  };

  drawHeader();

  if (professionals.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Nenhum profissional cadastrado para exibir neste catálogo.',
      pageWidth / 2,
      headerBottomY + 20,
      {align: 'center'},
    );
  } else {
    const pad = 4.5;
    const innerWidth = cardWidth - pad * 2;
    const rowGap = 6;
    let cursorY = headerBottomY;

    // Pair cards in rows of 2 so both columns share equal row height
    for (let i = 0; i < professionals.length; i += 2) {
      const rowItems = professionals.slice(i, i + 2);

      const prepared = rowItems.map((prof) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        const descLines = doc.splitTextToSize(prof.description || '', innerWidth) as string[];
        const locationText = `${prof.neighborhood} - ${prof.city}/${prof.state}`;
        const locationLines = doc.splitTextToSize(
          `Local: ${locationText}`,
          innerWidth,
        ) as string[];

        const headerHeight = 14.5;
        const descTopGap = 3.5;
        const lineHeight = 3.9;
        const descHeight = Math.max(lineHeight, descLines.length * lineHeight);
        const dividerGap = 4.5;
        const metaHeight = locationLines.length * lineHeight + 4.5;
        const cardHeight = Math.max(
          42,
          pad + headerHeight + descTopGap + descHeight + dividerGap + metaHeight + pad,
        );

        return {prof, descLines, locationLines, cardHeight, headerHeight, descTopGap, lineHeight};
      });

      const rowHeight = Math.max(...prepared.map((item) => item.cardHeight));

      if (cursorY + rowHeight > pageHeight - footerReserved) {
        doc.addPage();
        drawHeader();
        cursorY = headerBottomY;
      }

      prepared.forEach((item, colIndex) => {
        const {prof, descLines, locationLines, headerHeight, descTopGap, lineHeight} = item;
        const x = marginX + colIndex * (cardWidth + colGap);
        const y = cursorY;

        // Card container
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.3);
        doc.roundedRect(x, y, cardWidth, rowHeight, 2.5, 2.5, 'FD');

        // Avatar photo or monogram
        const avatarSize = 10.5;
        const avatarX = x + pad;
        const avatarY = y + pad;
        const photoFormat = prof.photo ? detectImageFormat(prof.photo) : null;
        let photoDrawn = false;

        if (prof.photo && photoFormat) {
          try {
            doc.addImage(prof.photo, photoFormat, avatarX, avatarY, avatarSize, avatarSize);
            photoDrawn = true;
          } catch {
            photoDrawn = false;
          }
        }

        if (!photoDrawn) {
          doc.setFillColor(241, 245, 249);
          doc.setDrawColor(226, 232, 240);
          doc.roundedRect(avatarX, avatarY, avatarSize, avatarSize, 5.25, 5.25, 'FD');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.5);
          doc.setTextColor(71, 85, 105);
          doc.text(
            getPersonInitials(prof.name),
            avatarX + avatarSize / 2,
            avatarY + avatarSize / 2 + 1.1,
            {align: 'center'},
          );
        }

        // Name, Category & Availability
        const textX = avatarX + avatarSize + 3;
        const textMaxW = innerWidth - avatarSize - 3;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        const nameLine = (doc.splitTextToSize(prof.name, textMaxW) as string[])[0] || '';
        doc.text(nameLine, textX, avatarY + 3.8);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(3, 105, 161);
        const categoryLine =
          (doc.splitTextToSize(prof.category, textMaxW) as string[])[0] || '';
        doc.text(categoryLine, textX, avatarY + 7.8);

        const [r, g, b] = AVAILABILITY_RGB[prof.availability];
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.2);
        doc.setTextColor(r, g, b);
        doc.text(prof.availability, textX, avatarY + 11.4);

        // Description
        const lineY = avatarY + headerHeight + descTopGap;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(51, 65, 85);
        doc.text(descLines, x + pad, lineY);

        // Divider above metadata
        const metaStartY = y + rowHeight - pad - (locationLines.length * lineHeight + 4.2);
        doc.setDrawColor(241, 245, 249);
        doc.setLineWidth(0.25);
        doc.line(x + pad, metaStartY - 2.6, x + cardWidth - pad, metaStartY - 2.6);

        // Location & Phone
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.6);
        doc.setTextColor(71, 85, 105);
        doc.text(locationLines, x + pad, metaStartY + 1);

        const phoneY = metaStartY + 1 + locationLines.length * lineHeight;
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 41, 59);
        doc.text(`Contato: ${prof.phone}`, x + pad, phoneY);
      });

      cursorY += rowHeight + rowGap;
    }
  }

  // Footers with page numbering
  const totalPages = doc.getNumberOfPages();
  const year = new Date().getFullYear();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 10, pageWidth - marginX, pageHeight - 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `© ${year} ${settings.brandName} — Todos os direitos reservados.`,
      marginX,
      pageHeight - 6,
    );
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 6, {
      align: 'right',
    });
  }

  const filename = `${sanitizeFilename(settings.brandName)}_catalogo.pdf`;
  doc.save(filename);
}
