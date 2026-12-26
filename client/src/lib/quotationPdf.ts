import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { CompanyProfile, SavedQuotation } from '../types';

const colors = {
  green: [31, 83, 57] as const,
  accent: [49, 117, 78] as const,
  text: [44, 57, 48] as const,
  muted: [103, 117, 107] as const,
  line: [220, 228, 221] as const,
  pale: [246, 249, 246] as const,
  white: [255, 255, 255] as const
};
const money = (value: number) => `INR ${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (value: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value));
const cleanFilename = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '_');

function buildQuotationPdf(quotation: SavedQuotation, companyProfile?: CompanyProfile) {
  const doc = new jsPDF({ format: 'a4', unit: 'mm' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 13;
  const contentWidth = pageWidth - margin * 2;
  const companyName = companyProfile?.name.trim() || 'BHASKRON';
  const validityDays = quotation.validityDays ?? 30;
  const validUntil = new Date(new Date(quotation.createdAt).getTime() + validityDays * 86_400_000).toISOString();
  const inverter = quotation.items.find(item => /inverter/i.test(`${item.productName} ${item.category}`));
  const inverterSummary = inverter
    ? [inverter.productName, inverter.manufacturer, inverter.model].filter(Boolean).join(' · ')
    : '—';
  const panelCount = quotation.assessment?.panelCount
    ?? quotation.items.filter(item => /panel|module/i.test(`${item.productName} ${item.category}`)).reduce((sum, item) => sum + item.quantity, 0);
  const roofArea = quotation.assessment?.roofAreaSqFt;
  const scopeLines = [
    quotation.items.some(item => !/service/i.test(item.category)) ? 'Supply of the equipment listed in this proposal.' : '',
    quotation.items.some(item => /install|commission/i.test(item.productName)) ? 'Installation and commissioning as listed in the quoted services.' : '',
    quotation.items.some(item => /transport|delivery/i.test(item.productName)) ? 'Delivery to the project site as listed in the quoted services.' : ''
  ].filter(Boolean);

  const drawPageHeader = () => {
    doc.setFillColor(...colors.green);
    doc.rect(0, 0, pageWidth, 2, 'F');
    let companyX = margin;
    if (companyProfile?.logo) {
      const imageType = companyProfile.logo.match(/^data:image\/(png|jpeg|webp);/i)?.[1]?.toUpperCase();
      if (imageType) {
        try {
          const image = doc.getImageProperties(companyProfile.logo);
          const scale = Math.min(18 / image.width, 18 / image.height);
          const imageWidth = image.width * scale;
          const imageHeight = image.height * scale;
          doc.addImage(companyProfile.logo, imageType, margin, 7 + (18 - imageHeight) / 2, imageWidth, imageHeight, undefined, 'FAST');
          companyX = margin + 22;
        } catch {
          // Continue without the logo if the browser cannot decode the saved image.
        }
      }
    }
    doc.setTextColor(...colors.text);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(doc.splitTextToSize(companyName, 82).slice(0, 1), companyX, 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...colors.muted);
    const contact = [
      companyProfile?.gstin ? `GSTIN ${companyProfile.gstin}` : '',
      companyProfile?.address ?? '',
      [companyProfile?.mobile, companyProfile?.email].filter(Boolean).join('  |  ')
    ].filter(Boolean);
    doc.text(doc.splitTextToSize(contact.join('  ·  '), 112).slice(0, 2), companyX, 16);

    const detailsX = pageWidth - margin;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...colors.green);
    doc.text(quotation.quotationNumber, detailsX, 9, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...colors.muted);
    doc.setFontSize(7);
    doc.text(`Issued ${date(quotation.createdAt)}  ·  Valid until ${date(validUntil)}`, detailsX, 14, { align: 'right' });
    doc.text(`Status: ${quotation.status.toUpperCase()}`, detailsX, 19, { align: 'right' });
    doc.setDrawColor(...colors.line);
    doc.line(margin, 28, pageWidth - margin, 28);
  };

  const sectionTitle = (title: string, x: number, y: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...colors.green);
    doc.text(title.toUpperCase(), x, y);
    doc.setDrawColor(...colors.line);
    doc.line(x, y + 2, pageWidth - margin, y + 2);
  };

  drawPageHeader();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(...colors.green);
  doc.text('Solar Proposal', margin, 39);
  const capacity = `${quotation.systemSizeKw.toLocaleString('en-IN', { maximumFractionDigits: 2 })} kW On-Grid Solar System`;
  doc.setFontSize(12);
  doc.setTextColor(...colors.text);
  doc.text(capacity, margin, 47);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...colors.muted);
  doc.text('Residential rooftop solar · Equipment, pricing and project terms', margin, 53);

  const customerY = 60;
  const customerHeight = 27;
  doc.setFillColor(...colors.pale);
  doc.setDrawColor(...colors.line);
  doc.roundedRect(margin, customerY, contentWidth, customerHeight, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...colors.accent);
  doc.text('PREPARED FOR', margin + 4, customerY + 6);
  doc.setFontSize(11);
  doc.setTextColor(...colors.text);
  doc.text(doc.splitTextToSize(quotation.customerSnapshot.name || 'Customer', contentWidth * 0.52).slice(0, 1), margin + 4, customerY + 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...colors.muted);
  const customerContact = [quotation.customerSnapshot.phone, quotation.customerSnapshot.email, quotation.customerSnapshot.address].filter(Boolean).join('  ·  ');
  doc.text(doc.splitTextToSize(customerContact || 'Contact details not provided', contentWidth * 0.58).slice(0, 2), margin + 4, customerY + 18);
  const siteX = margin + contentWidth * 0.66;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...colors.accent);
  doc.text('PROJECT LOCATION', siteX, customerY + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...colors.text);
  doc.text(doc.splitTextToSize(quotation.assessment?.location || 'Not specified', contentWidth * 0.31).slice(0, 2), siteX, customerY + 12);

  const summaryY = 95;
  sectionTitle('System Summary', margin, summaryY);
  const summary = [
    ['System capacity', `${quotation.systemSizeKw.toLocaleString('en-IN', { maximumFractionDigits: 2 })} kW`],
    ['Annual generation', quotation.assessment?.annualGenerationKwh !== undefined ? `${Math.round(quotation.assessment.annualGenerationKwh).toLocaleString('en-IN')} kWh` : '—'],
    ['Estimated savings', quotation.assessment?.annualBillSavings !== undefined ? money(quotation.assessment.annualBillSavings) : '—'],
    ['Roof area', roofArea !== undefined ? `${roofArea.toLocaleString('en-IN')} sq ft` : '—'],
    ['Panel count', panelCount ? `${panelCount.toLocaleString('en-IN')} panels` : '—'],
    ['Inverter', inverterSummary]
  ];
  const summaryGap = 3;
  const summaryCellWidth = (contentWidth - summaryGap * 2) / 3;
  const summaryCellHeight = 14;
  summary.forEach(([label, value], index) => {
    const col = index % 3;
    const row = Math.floor(index / 3);
    const x = margin + col * (summaryCellWidth + summaryGap);
    const y = summaryY + 7 + row * (summaryCellHeight + 2);
    doc.setDrawColor(...colors.line);
    doc.setFillColor(...colors.white);
    doc.roundedRect(x, y, summaryCellWidth, summaryCellHeight, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...colors.muted);
    doc.text(label, x + 3, y + 5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(index === 5 ? 8 : 9);
    doc.setTextColor(...colors.text);
    doc.text(doc.splitTextToSize(value, summaryCellWidth - 6).slice(0, 1), x + 3, y + 11);
  });

  const tableTitleY = 135;
  sectionTitle('Proposed Equipment & Services', margin, tableTitleY);
  const rowsPerPage = Math.min(15, quotation.items.length);
  const firstPageItems = quotation.items.slice(0, rowsPerPage);
  const continuationItems = quotation.items.slice(rowsPerPage);
  const makeRows = (items: SavedQuotation['items']) => items.map(item => [
    [item.productName, [item.manufacturer, item.model].filter(Boolean).join(' · ')].filter(Boolean).join('\n'),
    item.category,
    `${item.quantity.toLocaleString('en-IN', { maximumFractionDigits: 3 })} ${item.unit}`,
    money(item.unitPrice),
    `${item.gstRate}%`,
    money(item.amount)
  ]);
  const tableOptions = {
    margin: { left: margin, right: margin, bottom: 16 },
    head: [['EQUIPMENT / DESCRIPTION', 'TYPE', 'QTY', 'UNIT PRICE', 'GST', 'AMOUNT']],
    theme: 'grid' as const,
    styles: {
      font: 'helvetica' as const,
      fontSize: 7.5,
      cellPadding: 2,
      overflow: 'linebreak' as const,
      textColor: [...colors.text] as [number, number, number],
      lineColor: [...colors.line] as [number, number, number],
      lineWidth: 0.15
    },
    headStyles: { fillColor: [...colors.green] as [number, number, number], textColor: [...colors.white] as [number, number, number], fontStyle: 'bold' as const, fontSize: 7 },
    alternateRowStyles: { fillColor: [249, 251, 249] as [number, number, number] },
    columnStyles: {
      0: { cellWidth: 68 },
      1: { cellWidth: 29 },
      2: { cellWidth: 20, halign: 'right' as const },
      3: { cellWidth: 30, halign: 'right' as const },
      4: { cellWidth: 13, halign: 'right' as const },
      5: { cellWidth: 24, halign: 'right' as const }
    }
  };
  autoTable(doc, {
    ...tableOptions,
    startY: tableTitleY + 5,
    body: makeRows(firstPageItems),
    styles: { ...tableOptions.styles, fontSize: 7, cellPadding: 1.2 },
    headStyles: { ...tableOptions.headStyles, fontSize: 6.5, cellPadding: 1.5 }
  });

  doc.addPage();
  drawPageHeader();
  let pageTwoY = 36;
  if (continuationItems.length) {
    sectionTitle('Equipment & Services · Continued', margin, pageTwoY);
    autoTable(doc, {
      ...tableOptions,
      startY: pageTwoY + 5,
      body: makeRows(continuationItems),
      styles: { ...tableOptions.styles, fontSize: 5.8, cellPadding: 0.9 },
      headStyles: { ...tableOptions.headStyles, fontSize: 6, cellPadding: 1.1 }
    });
    pageTwoY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? pageTwoY + 16;
    pageTwoY += 6;
  }
  if (doc.getNumberOfPages() > 2 || pageTwoY > 155) {
    doc.addPage();
    drawPageHeader();
    pageTwoY = 36;
  }

  const pricingY = pageTwoY;
  const pricingWidth = 88;
  const columnGap = 6;
  const detailsX = margin + pricingWidth + columnGap;
  const detailsWidth = contentWidth - pricingWidth - columnGap;
  const pricingHeight = 47;
  doc.setDrawColor(...colors.line);
  doc.setFillColor(...colors.pale);
  doc.roundedRect(margin, pricingY, pricingWidth, pricingHeight, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...colors.green);
  doc.text('PRICE SUMMARY', margin + 4, pricingY + 7);
  const pricingRows: [string, number][] = [
    ['Subtotal', quotation.subtotal],
    ['Discount', -quotation.discount],
    ['Taxable amount', quotation.taxableAmount],
    ['GST · CGST/SGST or IGST as applicable', quotation.gstAmount]
  ];
  pricingRows.forEach(([label, value], index) => {
    const y = pricingY + 14 + index * 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(label.startsWith('GST') ? 6.5 : 8);
    doc.setTextColor(...colors.muted);
    doc.text(label, margin + 4, y);
    doc.setFontSize(8);
    doc.setTextColor(...colors.text);
    doc.text(money(value), margin + pricingWidth - 4, y, { align: 'right' });
  });
  const totalY = pricingY + pricingHeight + 6;
  doc.setFillColor(...colors.green);
  doc.roundedRect(margin, totalY, pricingWidth, 15, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...colors.white);
  doc.text('GRAND TOTAL', margin + 4, totalY + 9);
  doc.setFontSize(11);
  doc.text(money(quotation.grandTotal), margin + pricingWidth - 4, totalY + 9, { align: 'right' });

  doc.setDrawColor(...colors.line);
  doc.setFillColor(...colors.white);
  doc.roundedRect(detailsX, pricingY, detailsWidth, 27, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...colors.green);
  doc.text('PROPOSAL DETAILS', detailsX + 4, pricingY + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...colors.muted);
  doc.text(`Valid until ${date(validUntil)} · ${quotation.status.toUpperCase()}`, detailsX + 4, pricingY + 12);
  doc.text(`${quotation.systemSizeKw.toLocaleString('en-IN', { maximumFractionDigits: 2 })} kW · ${quotation.assessment?.location || 'Location not specified'}`, detailsX + 4, pricingY + 18);

  const colWidth = (contentWidth - columnGap) / 2;
  const rightColX = margin + colWidth + columnGap;
  const detailSections: [string, string][] = [
    ['Scope of work', scopeLines.join(' ') || 'Supply and services are limited to the equipment and services listed in this proposal.'],
    ['Payment terms', quotation.paymentTerms || 'As agreed between the customer and the company.'],
    ['Delivery & installation', [quotation.deliveryTimeline, quotation.installationTimeline].filter(Boolean).join(' · ') || 'Timeline to be agreed before order confirmation.'],
    ['Equipment & installation warranty', quotation.warrantyNotes || 'Warranty coverage as provided by the respective equipment manufacturers and quoted services.'],
    ['Assumptions & exclusions', quotation.notes || 'Generation is estimated from the available site inputs. Actual output depends on site conditions, shading, weather and utility approvals. Civil or structural work not listed in the equipment/services above is excluded.']
  ];
  let termsY = pricingY + 32;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...colors.green);
  doc.text('SCOPE & TERMS', detailsX + 1, termsY);
  doc.setDrawColor(...colors.line);
  doc.line(detailsX + 1, termsY + 2, pageWidth - margin, termsY + 2);
  termsY += 7;
  detailSections.forEach(([label, value]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(...colors.accent);
    doc.text(label, detailsX + 1, termsY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(...colors.text);
    const lines = doc.splitTextToSize(value, detailsWidth - 2);
    doc.text(lines, detailsX + 1, termsY + 3);
    termsY += 5 + lines.length * 2.5;
  });
  const bottomY = Math.max(totalY + 19, termsY + 2);
  const bankDetails = [
    companyProfile?.bankName ? `Bank: ${companyProfile.bankName}` : '',
    companyProfile?.bankAccountName ? `Account name: ${companyProfile.bankAccountName}` : '',
    companyProfile?.bankAccountNumber ? `Account no.: ${companyProfile.bankAccountNumber}` : '',
    companyProfile?.bankIfsc ? `IFSC: ${companyProfile.bankIfsc}` : '',
    companyProfile?.bankBranch ? `Branch: ${companyProfile.bankBranch}` : '',
    companyProfile?.upiId ? `UPI: ${companyProfile.upiId}` : ''
  ].filter(Boolean);
  const paymentBlockHeight = Math.max(39, 10 + Math.ceil(bankDetails.length / 2) * 6);
  doc.setDrawColor(...colors.line);
  doc.setFillColor(...colors.pale);
  doc.roundedRect(margin, bottomY, colWidth, paymentBlockHeight, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...colors.green);
  doc.text('BANK & PAYMENT DETAILS', margin + 4, bottomY + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...colors.text);
  if (bankDetails.length) {
    bankDetails.forEach((detail, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      doc.text(doc.splitTextToSize(detail, colWidth / 2 - 7).slice(0, 1), margin + 4 + col * (colWidth / 2), bottomY + 12 + row * 5);
    });
  } else {
    doc.text('Add bank and UPI details in Settings → Company Profile.', margin + 4, bottomY + 13);
  }

  const acceptanceX = rightColX;
  doc.setDrawColor(...colors.line);
  doc.setFillColor(...colors.white);
  doc.roundedRect(acceptanceX, bottomY, colWidth, paymentBlockHeight, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...colors.green);
  doc.text('CUSTOMER ACCEPTANCE', acceptanceX + 4, bottomY + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...colors.muted);
  doc.text('I accept this proposal and its stated terms.', acceptanceX + 4, bottomY + 12);
  doc.setDrawColor(...colors.line);
  doc.line(acceptanceX + 4, bottomY + 19, acceptanceX + colWidth - 4, bottomY + 19);
  doc.setFontSize(6.5);
  doc.text('Customer signature / name                         Date', acceptanceX + 4, bottomY + 23);
  const signatory = companyProfile?.authorizedSignatory || companyProfile?.contactName;
  if (signatory) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...colors.text);
    doc.text(`Authorized signatory: ${signatory}`, acceptanceX + 4, bottomY + 30);
  }

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    if (page > 2) drawPageHeader();
    doc.setDrawColor(...colors.line);
    doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...colors.muted);
    doc.text(`${companyName}  ·  ${quotation.quotationNumber}  ·  Page ${page} of ${pageCount}`, pageWidth / 2, pageHeight - 7, { align: 'center' });
  }
  return doc;
}

export function createQuotationPdf(quotation: SavedQuotation, companyProfile?: CompanyProfile) {
  return buildQuotationPdf(quotation, companyProfile).output('blob');
}

export function downloadQuotationPdf(quotation: SavedQuotation, companyProfile?: CompanyProfile) {
  buildQuotationPdf(quotation, companyProfile).save(`${cleanFilename(quotation.quotationNumber)}.pdf`);
}
