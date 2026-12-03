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

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('BEN-MAT SERVICES', 14, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(225, 200, 140);
  doc.text('Au pays, en toute confiance  |  Vérifier · Agir · Prouver', 14, 23);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(title, 196, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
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

  let y = 44;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(report.title, 14, y);
  y += 8;

  // Info grid
  doc.setFillColor(248, 249, 251);
  doc.setDrawColor(226, 232, 240);
  doc.rect(14, y, 182, 28, 'FD');

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('Client :', 18, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.text(`${mission.clientName} (${mission.clientEmail})`, 42, y + 7);

  doc.setFont('helvetica', 'bold');
  doc.text('Service :', 18, y + 14);
  doc.setFont('helvetica', 'normal');
  doc.text(mission.serviceName, 42, y + 14);

  doc.setFont('helvetica', 'bold');
  doc.text('Lieu :', 18, y + 21);
  doc.setFont('helvetica', 'normal');
  doc.text(mission.location, 42, y + 21);

  doc.setFont('helvetica', 'bold');
  doc.text('Date visite :', 125, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.text(report.visitDate, 150, y + 7);

  doc.setFont('helvetica', 'bold');
  doc.text('Statut :', 125, y + 14);
  doc.setFont('helvetica', 'normal');
  doc.text(mission.status, 150, y + 14);

  doc.setFont('helvetica', 'bold');
  doc.text('Responsable :', 125, y + 21);
  doc.setFont('helvetica', 'normal');
  doc.text(report.authorName, 150, y + 21);

  y += 36;

  const writeSection = (heading: string, content: string) => {
    if (y > 250) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(11, 29, 58);
    doc.text(heading, 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(content || '—', 180) as string[];
    doc.text(lines, 14, y);
    y += lines.length * 4.8 + 6;
  };

  writeSection('1. Description des opérations effectuées', report.operationsSummary);
  if (report.observations) {
    writeSection('2. Observations terrain', report.observations);
  }
  if (report.conclusion) {
    writeSection('3. Conclusion et recommandations', report.conclusion);
  }

  // Provision & Expenses summary
  if (y > 230) {
    doc.addPage();
    y = 20;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(11, 29, 58);
  doc.text('4. État des dépenses sur provision', 14, y);
  y += 6;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Provision totale allouée : $${mission.provisionTotalUsd.toFixed(2)} USD   |   Dépensé : $${mission.provisionSpentUsd.toFixed(2)} USD   |   Solde restant : $${Math.max(0, mission.provisionTotalUsd - mission.provisionSpentUsd).toFixed(2)} USD`,
    14,
    y
  );
  y += 6;

  if (expenses.length > 0) {
    expenses.slice(0, 12).forEach((exp) => {
      if (y > 268) {
        doc.addPage();
        y = 20;
      }
      doc.text(
        `• ${exp.expenseDate} — ${exp.title} : $${exp.amountUsd.toFixed(2)} USD (${exp.validated ? 'Validée' : 'En attente'})`,
        16,
        y
      );
      y += 5;
    });
  } else {
    doc.text('Aucune dépense enregistrée à date sur ce rapport.', 16, y);
    y += 5;
  }

  y += 6;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Établi par : ${report.authorName}${report.validated && report.validatedByName ? ` — Validé par : ${report.validatedByName}` : ''}`,
    14,
    Math.min(y, 270)
  );

  addFooter(doc, settings);
  doc.save(`BEN-MAT_Rapport_${mission.referenceCode}.pdf`);
}

export function downloadQuotePdf(quote: QuoteRecord, settings?: PublicSettings) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  addBrandHeader(doc, 'DEVIS PERSONNALISÉ', quote.quoteNumber);

  let y = 44;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`Client : ${quote.clientName}`, 14, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`E-mail : ${quote.clientEmail}`, 14, y + 6);
  doc.text(`Dossier demande : ${quote.requestReference || quote.requestId}`, 14, y + 12);
  doc.text(`Service : ${quote.serviceName}`, 14, y + 18);

  y += 28;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(11, 29, 58);
  doc.text('Périmètre de la mission', 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const scopeLines = doc.splitTextToSize(quote.scopeSummary, 180) as string[];
  doc.text(scopeLines, 14, y);
  y += scopeLines.length * 5 + 8;

  // Financial breakdown
  doc.setFillColor(248, 249, 251);
  doc.setDrawColor(226, 232, 240);
  doc.rect(14, y, 182, 52, 'FD');

  const rows: Array<[string, string]> = [
    ['Honoraires BEN-MAT SERVICES', `$${quote.feesUsd.toFixed(2)} USD`],
    ['Provision pour frais (suivie séparément sur reçus)', `$${quote.provisionUsd.toFixed(2)} USD`],
    [`Options (${quote.optionsLabel || 'Aucune'})`, `$${quote.optionsUsd.toFixed(2)} USD`],
    ['Frais d’urgence (sous 48 h)', `$${quote.urgencyFeeUsd.toFixed(2)} USD`],
    ['TOTAL ESTIMÉ DU DEVIS', `$${quote.totalUsd.toFixed(2)} USD`],
    ['Acompte à régler à l’acceptation', `$${quote.depositUsd.toFixed(2)} USD`],
    ['Solde estimé en fin de mission', `$${quote.balanceUsd.toFixed(2)} USD`],
  ];

  let ry = y + 7;
  rows.forEach(([label, val], idx) => {
    doc.setFont('helvetica', idx >= 4 ? 'bold' : 'normal');
    doc.setTextColor(idx === 4 ? 11 : 30, idx === 4 ? 29 : 41, idx === 4 ? 58 : 59);
    doc.text(label, 18, ry);
    doc.text(val, 192, ry, { align: 'right' });
    ry += 6.5;
  });

  y += 62;
  if (quote.termsAccepted) {
    doc.setFont('helvetica', 'bold');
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

  let y = 46;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Facture n° : ${payment.invoiceNumber}`, 14, y);
  doc.text(`Reçu n° : ${payment.receiptNumber}`, 196, y, { align: 'right' });

  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Client : ${payment.clientName} (${payment.clientEmail})`, 14, y);
  doc.text(`Type : ${payment.type.toUpperCase()}`, 14, y + 6);
  doc.text(`Moyen de paiement : ${payment.method}`, 14, y + 12);
  doc.text(`Référence transaction : ${payment.providerReference || 'En attente de confirmation'}`, 14, y + 18);
  doc.text(`Statut : ${payment.status}${payment.isSandboxTest ? ' (TEST SANDBOX)' : ''}`, 14, y + 24);

  y += 34;
  doc.setFillColor(248, 249, 251);
  doc.setDrawColor(226, 232, 240);
  doc.rect(14, y, 182, 40, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.text('Détail financier & séparation comptable', 18, y + 8);
  doc.setFont('helvetica', 'normal');
  doc.text(`Montant total (USD) : $${payment.amountUsd.toFixed(2)} USD`, 18, y + 16);
  doc.text(
    `Montant réglé (${payment.currencyPaid}) : ${payment.amountPaidOriginal.toLocaleString('fr-FR')} ${payment.currencyPaid} (taux : 1 USD = ${payment.exchangeRateUsed} CDF)`,
    18,
    y + 23
  );
  doc.text(
    `Ventilation : Honoraires $${payment.feesPortionUsd.toFixed(2)} USD  |  Provision client séparée $${payment.provisionPortionUsd.toFixed(2)} USD`,
    18,
    y + 30
  );

  if (payment.method === 'bank_transfer' && settings?.bankIban) {
    y += 50;
    doc.setFont('helvetica', 'bold');
    doc.text('Coordonnées bancaires autorisées pour virement :', 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`Bénéficiaire : ${settings.bankBeneficiary || 'BEN-MAT SERVICES (à confirmer)'}`, 14, y + 6);
    doc.text(`IBAN : ${settings.bankIban}`, 14, y + 12);
    doc.text(`BIC / SWIFT : ${settings.bankBic || '—'}`, 14, y + 18);
  }

  addFooter(doc, settings);
  doc.save(`BEN-MAT_${payment.receiptNumber}.pdf`);
}
