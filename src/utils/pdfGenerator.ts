import { jsPDF } from 'jspdf';
import type {
  MissionExpense,
  MissionRecord,
  MissionReport,
  PaymentRecord,
  PublicSettings,
  QuoteRecord,
} from '../types';

function addBrandHeader(doc: jsPDF, title: string, subtitle: string) {
  // Navy top bar
  doc.setFillColor(11, 29, 58);
  doc.rect(0, 0, 210, 32, 'F');
  // Gold accent rule
  doc.setFillColor(201, 162, 77);
  doc.rect(0, 32, 210, 2, 'F');

  // Official Logo Emblem (Gold shield / circle with BM monogram)
  doc.setFillColor(201, 162, 77);
  doc.circle(22, 16, 7, 'F');
  doc.setFillColor(11, 29, 58);
  doc.circle(22, 16, 5.5, 'F');
  doc.setTextColor(201, 162, 77);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('BM', 22, 19, { align: 'center' });

  // Brand Name & Slogan
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('BEN-MAT SERVICES', 33, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(225, 200, 140);
  doc.text('Au pays, en toute confiance  |  Vérifier · Agir · Prouver', 33, 23);

  // Document Title & Subtitle (right-aligned)
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(title, 196, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(subtitle, 196, 23, { align: 'right' });
}

function addFooter(doc: jsPDF, settings?: PublicSettings) {
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, 280, 196, 280);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    const addressText = settings?.kinshasaAddress || 'Kinshasa, République démocratique du Congo';
    const emailText = settings?.contactEmail || 'contact@benmat-services.com';
    doc.text(`BEN-MAT SERVICES — ${addressText} — ${emailText}`, 14, 286);
    doc.text(`Page ${i} / ${pageCount}`, 196, 286, { align: 'right' });
  }
}

export function downloadMissionReportPdf(params: {
  mission: MissionRecord;
  report: MissionReport;
  expenses: MissionExpense[];
  settings?: PublicSettings;
}) {
  const { mission, report, expenses, settings } = params;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addBrandHeader(doc, 'RAPPORT DE MISSION', `Réf. ${mission.referenceCode}`);

  let y = 42;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(report.title, 14, y);
  y += 6;

  // Tabular Info Grid
  const gridRows: Array<[string, string, string, string]> = [
    ['Client :', `${mission.clientName} (${mission.clientEmail})`, 'Date visite :', report.visitDate],
    ['Service :', mission.serviceName, 'Statut :', mission.status],
    ['Lieu :', mission.location, 'Responsable :', report.authorName],
  ];

  doc.setFillColor(11, 29, 58);
  doc.rect(14, y, 182, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text('INFORMATIONS DE LA MISSION', 18, y + 5);
  y += 7;

  doc.setDrawColor(203, 213, 225);
  doc.setFontSize(8.5);
  gridRows.forEach(([l1, v1, l2, v2], idx) => {
    const rowY = y + idx * 7;
    doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 249 : 255, idx % 2 === 0 ? 251 : 255);
    doc.rect(14, rowY, 182, 7, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(l1, 18, rowY + 5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(v1, 45, rowY + 5);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(l2, 120, rowY + 5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(v2, 150, rowY + 5);
  });

  y += gridRows.length * 7 + 8;

  const writeSection = (heading: string, content: string) => {
    if (y > 245) {
      doc.addPage();
      y = 20;
    }
    doc.setFillColor(241, 245, 249);
    doc.rect(14, y, 182, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(11, 29, 58);
    doc.text(heading, 18, y + 4.5);
    y += 8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(content || '—', 178) as string[];
    doc.text(lines, 16, y);
    y += lines.length * 4.5 + 6;
  };

  writeSection('1. Description des opérations effectuées', report.operationsSummary);
  if (report.observations) {
    writeSection('2. Observations terrain', report.observations);
  }
  if (report.conclusion) {
    writeSection('3. Conclusion et recommandations', report.conclusion);
  }

  // Provision & Expenses Tabular Table
  if (y > 230) {
    doc.addPage();
    y = 20;
  }
  doc.setFillColor(11, 29, 58);
  doc.rect(14, y, 182, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text('4. État tabulaire des dépenses sur provision', 18, y + 4.5);
  y += 6;

  // Summary box
  doc.setFillColor(248, 249, 251);
  doc.setDrawColor(226, 232, 240);
  doc.rect(14, y, 182, 12, 'FD');
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`Provision totale : $${mission.provisionTotalUsd.toFixed(2)} USD`, 18, y + 7.5);
  doc.text(`Dépensé : $${mission.provisionSpentUsd.toFixed(2)} USD`, 85, y + 7.5);
  doc.text(`Solde restant : $${Math.max(0, mission.provisionTotalUsd - mission.provisionSpentUsd).toFixed(2)} USD`, 145, y + 7.5);
  y += 16;

  // Expenses table headers
  doc.setFillColor(226, 232, 240);
  doc.rect(14, y, 182, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Date', 18, y + 4.5);
  doc.text('Intitulé de la dépense', 45, y + 4.5);
  doc.text('Montant (USD)', 150, y + 4.5);
  doc.text('Statut', 178, y + 4.5);
  y += 6;

  if (expenses.length > 0) {
    expenses.slice(0, 10).forEach((exp, idx) => {
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
      doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 248);
      doc.rect(14, y, 182, 6, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      doc.text(exp.expenseDate, 18, y + 4);
      doc.text(exp.title.slice(0, 50), 45, y + 4);
      doc.text(`$${exp.amountUsd.toFixed(2)}`, 150, y + 4);
      doc.text(exp.validated ? 'Validée' : 'En attente', 178, y + 4);
      y += 6;
    });
  } else {
    doc.setFillColor(255, 255, 255);
    doc.rect(14, y, 182, 6, 'FD');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Aucune dépense enregistrée à date sur ce rapport.', 18, y + 4);
    y += 6;
  }

  y += 8;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Rédigé par : ${report.authorName}${report.validated && report.validatedByName ? ` — Validé par : ${report.validatedByName}` : ''}`,
    14,
    Math.min(y, 270)
  );

  addFooter(doc, settings);
  doc.save(`BEN-MAT_Rapport_${mission.referenceCode}.pdf`);
}

export function downloadQuotePdf(quote: QuoteRecord, settings?: PublicSettings) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addBrandHeader(doc, 'DEVIS PERSONNALISÉ', quote.quoteNumber);

  let y = 42;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('INFORMATIONS CLIENT & DOSSIER', 14, y);
  y += 5;

  const clientRows: Array<[string, string]> = [
    ['Client :', `${quote.clientName} (${quote.clientEmail})`],
    ['Référence demande :', quote.requestReference || quote.requestId],
    ['Service commandé :', quote.serviceName],
  ];

  clientRows.forEach(([l, v], idx) => {
    const rowY = y + idx * 6.5;
    doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 249 : 255, idx % 2 === 0 ? 251 : 255);
    doc.rect(14, rowY, 182, 6.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(l, 18, rowY + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(v, 55, rowY + 4.5);
  });

  y += clientRows.length * 6.5 + 8;

  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, 182, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(11, 29, 58);
  doc.text('Périmètre détaillé de la mission', 18, y + 4.5);
  y += 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const scopeLines = doc.splitTextToSize(quote.scopeSummary, 178) as string[];
  doc.text(scopeLines, 16, y);
  y += scopeLines.length * 4.5 + 10;

  // Financial Tabular Breakdown Table
  doc.setFillColor(11, 29, 58);
  doc.rect(14, y, 182, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text('DÉTAIL FINANCIER DU DEVIS', 18, y + 4.5);
  doc.text('MONTANT (USD)', 180, y + 4.5, { align: 'right' });
  y += 6;

  const finRows: Array<[string, string, boolean]> = [
    ['Honoraires BEN-MAT SERVICES', `$${quote.feesUsd.toFixed(2)} USD`, false],
    ['Provision pour frais (suivie sur reçus)', `$${quote.provisionUsd.toFixed(2)} USD`, false],
    [`Options (${quote.optionsLabel || 'Aucune'})`, `$${quote.optionsUsd.toFixed(2)} USD`, false],
    ['Frais d’urgence (sous 48 h)', `$${quote.urgencyFeeUsd.toFixed(2)} USD`, false],
    ['TOTAL ESTIMÉ DU DEVIS', `$${quote.totalUsd.toFixed(2)} USD`, true],
    ['Acompte à régler à l’acceptation', `$${quote.depositUsd.toFixed(2)} USD`, false],
    ['Solde estimé en fin de mission', `$${quote.balanceUsd.toFixed(2)} USD`, false],
  ];

  finRows.forEach(([label, val, isTotal], idx) => {
    const rowY = y + idx * 7;
    doc.setFillColor(isTotal ? 254 : idx % 2 === 0 ? 248 : 255, isTotal ? 243 : idx % 2 === 0 ? 249 : 255, isTotal ? 199 : idx % 2 === 0 ? 251 : 255);
    doc.rect(14, rowY, 182, 7, 'FD');
    doc.setFont('helvetica', isTotal ? 'bold' : 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(isTotal ? 11 : 30, isTotal ? 29 : 41, isTotal ? 58 : 59);
    doc.text(label, 18, rowY + 5);
    doc.text(val, 192, rowY + 5, { align: 'right' });
  });

  y += finRows.length * 7 + 10;
  if (quote.termsAccepted) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(22, 163, 74);
    doc.text(
      `Devis accepté en ligne par ${quote.signatureName || quote.clientName} (${quote.acceptedAt || ''})`,
      14,
      y
    );
  }

  addFooter(doc, settings);
  doc.save(`BEN-MAT_Devis_${quote.quoteNumber}.pdf`);
}

export function downloadReceiptPdf(payment: PaymentRecord, settings?: PublicSettings) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addBrandHeader(
    doc,
    payment.status === 'confirmed' ? 'REÇU & FACTURE ACQUITTÉE' : 'FACTURE PRO FORMA',
    payment.receiptNumber
  );

  let y = 42;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('INFORMATIONS DE FACTURATION', 14, y);
  y += 5;

  const headerRows: Array<[string, string, string, string]> = [
    ['Facture n° :', payment.invoiceNumber, 'Reçu n° :', payment.receiptNumber],
    ['Client :', `${payment.clientName} (${payment.clientEmail})`, 'Date :', new Date().toLocaleDateString('fr-FR')],
    ['Type :', payment.type.toUpperCase(), 'Moyen :', payment.method],
    ['Statut :', `${payment.status}${payment.isSandboxTest ? ' (TEST SANDBOX)' : ''}`, 'Réf. Paiement :', payment.providerReference || 'En attente'],
  ];

  doc.setDrawColor(203, 213, 225);
  headerRows.forEach(([l1, v1, l2, v2], idx) => {
    const rowY = y + idx * 6.5;
    doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 249 : 255, idx % 2 === 0 ? 251 : 255);
    doc.rect(14, rowY, 182, 6.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(l1, 18, rowY + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(v1, 45, rowY + 4.5);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(l2, 120, rowY + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(v2, 150, rowY + 4.5);
  });

  y += headerRows.length * 6.5 + 8;

  // Tabular Financial Breakdown Table
  doc.setFillColor(11, 29, 58);
  doc.rect(14, y, 182, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text('DÉTAIL FINANCIER & VENTILATION COMPTABLE', 18, y + 4.5);
  doc.text('VALEUR', 180, y + 4.5, { align: 'right' });
  y += 6;

  const payRows: Array<[string, string]> = [
    ['Montant total (USD)', `$${payment.amountUsd.toFixed(2)} USD`],
    [`Montant réglé (${payment.currencyPaid})`, `${payment.amountPaidOriginal.toLocaleString('fr-FR')} ${payment.currencyPaid} (taux : 1 USD = ${payment.exchangeRateUsed} CDF)`],
    ['Honoraires BEN-MAT SERVICES', `$${payment.feesPortionUsd.toFixed(2)} USD`],
    ['Provision client séparée (frais sur reçus)', `$${payment.provisionPortionUsd.toFixed(2)} USD`],
  ];

  payRows.forEach(([label, val], idx) => {
    const rowY = y + idx * 7;
    doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 249 : 255, idx % 2 === 0 ? 251 : 255);
    doc.rect(14, rowY, 182, 7, 'FD');
    doc.setFont('helvetica', idx === 0 ? 'bold' : 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(label, 18, rowY + 5);
    doc.text(val, 192, rowY + 5, { align: 'right' });
  });

  y += payRows.length * 7 + 10;

  if (payment.method === 'bank_transfer' && settings?.bankIban) {
    doc.setFillColor(241, 245, 249);
    doc.rect(14, y, 182, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(11, 29, 58);
    doc.text('COORDONNÉES BANCAIRES POUR VIREMENT', 18, y + 4.5);
    y += 6;

    const bankRows: Array<[string, string]> = [
      ['Bénéficiaire', settings.bankBeneficiary || 'BEN-MAT SERVICES'],
      ['IBAN', settings.bankIban],
      ['BIC / SWIFT', settings.bankBic || '—'],
    ];

    bankRows.forEach(([l, v], idx) => {
      const rowY = y + idx * 6.5;
      doc.setFillColor(255, 255, 255);
      doc.rect(14, rowY, 182, 6.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(l, 18, rowY + 4.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(15, 23, 42);
      doc.text(v, 45, rowY + 4.5);
    });
  }

  addFooter(doc, settings);
  doc.save(`BEN-MAT_${payment.receiptNumber}.pdf`);
}
