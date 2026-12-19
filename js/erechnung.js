/* E-Rechnung: Beträge, Steuer und XRechnung 3.0 im UBL-2.1-Format (EN 16931).
   Reine Funktionen ohne DOM, damit sie im Browser und in Node testbar sind. */
(function (root) {
const r2 = n => Math.round((+n + (n >= 0 ? 1 : -1) * Number.EPSILON) * 100) / 100;
const amt = n => r2(n).toFixed(2);
const qty = n => String(Math.round(+n * 10000) / 10000);
const x = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));

/* Einheiten (UN/ECE Rec. 20) */
const UNITS = { 'Stk': 'H87', 'm²': 'MTK', 'Std': 'HUR', 'Tag': 'DAY', 'pauschal': 'LS', 'km': 'KMT', 'kg': 'KGM', 'lfm': 'MTR' };
const VAT_RATES = [19, 7];
const TYPE = { rechnung: ['380', 'Rechnung'], abschlag: ['326', 'Abschlagsrechnung'], schluss: ['380', 'Schlussrechnung'], storno: ['381', 'Stornorechnung (Gutschrift)'] };

/* Summen eines Belegs: Positionen [{t,q,u,p,vat}], Vorauszahlungen [{gross}] */
function calc(doc) {
  const lines = (doc.pos || []).map(l => ({ ...l, net: r2((+l.q || 0) * (+l.p || 0)) }));
  const groups = {};
  lines.forEach(l => { const k = +l.vat; groups[k] = r2((groups[k] || 0) + l.net); });
  const taxes = Object.keys(groups).map(Number).sort((a, b) => b - a).map(rate => ({ rate, base: groups[rate], tax: r2(groups[rate] * rate / 100) }));
  const net = r2(lines.reduce((s, l) => s + l.net, 0));
  const tax = r2(taxes.reduce((s, t) => s + t.tax, 0));
  const gross = r2(net + tax);
  const prepaid = r2((doc.prepaid || []).reduce((s, p) => s + (+p.gross || 0), 0));
  return { lines, taxes, net, tax, gross, prepaid, payable: r2(gross - prepaid) };
}

/* Pflichtangaben vor dem Festschreiben (Auszug aus EN 16931 und den XRechnung-Regeln BR-DE) */
function check(doc, seller, buyer) {
  const out = [], need = (ok, msg, rule) => { if (!ok) out.push({ msg, rule }); };
  const c = calc(doc);
  need(seller.name, 'Name des Verkäufers fehlt', 'BT-27');
  need(seller.street && seller.zip && seller.city, 'Anschrift des Verkäufers unvollständig', 'BR-DE-3/4');
  need(/^[A-Z]{2}[0-9A-Z]{8,12}$/.test(seller.vatId || ''), 'USt-IdNr. des Verkäufers fehlt oder ist ungültig', 'BT-31');
  need(seller.contact && seller.phone && seller.email, 'Ansprechpartner, Telefon und E-Mail des Verkäufers erforderlich', 'BR-DE-2');
  need(/@/.test(seller.email || ''), 'Elektronische Adresse des Verkäufers fehlt', 'BT-34');
  need(/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test((seller.iban || '').replace(/\s/g, '')), 'IBAN fehlt oder ist ungültig', 'BR-DE-23');
  need(buyer.name, 'Name des Kunden fehlt', 'BT-44');
  need(buyer.street && buyer.zip && buyer.city, 'Anschrift des Kunden unvollständig', 'BR-DE-8/9');
  need(/@/.test(buyer.email || ''), 'Rechnungs-E-Mail des Kunden fehlt', 'BT-49');
  need(doc.buyerRef || buyer.buyerRef, 'Käuferreferenz (Leitweg-ID oder Bestellzeichen) fehlt', 'BR-DE-15');
  need(c.lines.length, 'Mindestens eine Position erforderlich', 'BG-25');
  need(c.lines.every(l => (l.t || '').trim()), 'Jede Position braucht eine Bezeichnung', 'BT-153');
  need(c.lines.every(l => +l.p >= 0 && +l.q > 0), 'Mengen müssen positiv sein, Preise dürfen nicht negativ sein', 'BR-27');
  need(c.lines.every(l => VAT_RATES.includes(+l.vat)), 'Nur 19 % oder 7 % USt vorgesehen', 'BR-S-05');
  need(doc.from && doc.to, 'Leistungszeitraum fehlt', 'BG-14');
  need(doc.d && doc.due, 'Rechnungs- und Fälligkeitsdatum erforderlich', 'BT-2/BT-9');
  need(c.payable >= 0, 'Restbetrag ist negativ: Vorauszahlungen prüfen', 'BT-115');
  return out;
}

function party(p, isSeller) {
  return `<cac:Party>
      <cbc:EndpointID schemeID="EM">${x(p.email)}</cbc:EndpointID>
      <cac:PartyName><cbc:Name>${x(p.name)}</cbc:Name></cac:PartyName>
      <cac:PostalAddress>
        <cbc:StreetName>${x(p.street)}</cbc:StreetName>
        <cbc:CityName>${x(p.city)}</cbc:CityName>
        <cbc:PostalZone>${x(p.zip)}</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>${x(p.country || 'DE')}</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>${p.vatId ? `
      <cac:PartyTaxScheme><cbc:CompanyID>${x(p.vatId)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ''}
      <cac:PartyLegalEntity><cbc:RegistrationName>${x(p.name)}</cbc:RegistrationName>${isSeller && p.register ? `<cbc:CompanyID>${x(p.register)}</cbc:CompanyID>` : ''}</cac:PartyLegalEntity>${isSeller ? `
      <cac:Contact><cbc:Name>${x(p.contact)}</cbc:Name><cbc:Telephone>${x(p.phone)}</cbc:Telephone><cbc:ElectronicMail>${x(p.email)}</cbc:ElectronicMail></cac:Contact>` : (p.contact ? `
      <cac:Contact><cbc:Name>${x(p.contact)}</cbc:Name>${p.phone ? `<cbc:Telephone>${x(p.phone)}</cbc:Telephone>` : ''}${p.email ? `<cbc:ElectronicMail>${x(p.email)}</cbc:ElectronicMail>` : ''}</cac:Contact>` : '')}
    </cac:Party>`;
}
const taxCat = rate => `<cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>${rate}</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory>`;

/* XRechnung 3.0 als UBL Invoice bzw. CreditNote (Storno) */
function xml(doc, seller, buyer) {
  const c = calc(doc), cn = doc.kind === 'storno', R = cn ? 'CreditNote' : 'Invoice', E = 'currencyID="EUR"';
  const [code] = TYPE[doc.kind] || TYPE.rechnung;
  const refs = (doc.billingRefs || []).map(r => `
  <cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>${x(r.no)}</cbc:ID>${r.d ? `<cbc:IssueDate>${x(r.d)}</cbc:IssueDate>` : ''}</cac:InvoiceDocumentReference></cac:BillingReference>`).join('');
  const notes = (doc.notes || []).filter(Boolean).map(n => `
  <cbc:Note>${x(n)}</cbc:Note>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<ubl:${R} xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:${R}-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>${x(doc.no)}</cbc:ID>
  <cbc:IssueDate>${x(doc.d)}</cbc:IssueDate>${cn ? '' : `
  <cbc:DueDate>${x(doc.due)}</cbc:DueDate>`}
  <cbc:${R}TypeCode>${code}</cbc:${R}TypeCode>${notes}
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>${x(doc.buyerRef || buyer.buyerRef)}</cbc:BuyerReference>
  <cac:InvoicePeriod><cbc:StartDate>${x(doc.from)}</cbc:StartDate><cbc:EndDate>${x(doc.to)}</cbc:EndDate></cac:InvoicePeriod>${doc.orderRef ? `
  <cac:OrderReference><cbc:ID>${x(doc.orderRef)}</cbc:ID></cac:OrderReference>` : ''}${refs}${doc.offerNo ? `
  <cac:AdditionalDocumentReference><cbc:ID>${x(doc.offerNo)}</cbc:ID><cbc:DocumentDescription>Angebot</cbc:DocumentDescription></cac:AdditionalDocumentReference>` : ''}${doc.project && !cn ? `
  <cac:ProjectReference><cbc:ID>${x(doc.project)}</cbc:ID></cac:ProjectReference>` : ''}
  <cac:AccountingSupplierParty>
    ${party(seller, true)}
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    ${party(buyer, false)}
  </cac:AccountingCustomerParty>
  <cac:PaymentMeans>
    <cbc:PaymentMeansCode>58</cbc:PaymentMeansCode>
    <cbc:PaymentID>${x(doc.no)}</cbc:PaymentID>
    <cac:PayeeFinancialAccount>
      <cbc:ID>${x((seller.iban || '').replace(/\s/g, ''))}</cbc:ID>
      <cbc:Name>${x(seller.name)}</cbc:Name>${seller.bic ? `
      <cac:FinancialInstitutionBranch><cbc:ID>${x(seller.bic)}</cbc:ID></cac:FinancialInstitutionBranch>` : ''}
    </cac:PayeeFinancialAccount>
  </cac:PaymentMeans>
  <cac:PaymentTerms><cbc:Note>${x(doc.terms || '')}</cbc:Note></cac:PaymentTerms>
  <cac:TaxTotal>
    <cbc:TaxAmount ${E}>${amt(c.tax)}</cbc:TaxAmount>${c.taxes.map(t => `
    <cac:TaxSubtotal>
      <cbc:TaxableAmount ${E}>${amt(t.base)}</cbc:TaxableAmount>
      <cbc:TaxAmount ${E}>${amt(t.tax)}</cbc:TaxAmount>
      ${taxCat(t.rate)}
    </cac:TaxSubtotal>`).join('')}
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount ${E}>${amt(c.net)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount ${E}>${amt(c.net)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount ${E}>${amt(c.gross)}</cbc:TaxInclusiveAmount>${c.prepaid ? `
    <cbc:PrepaidAmount ${E}>${amt(c.prepaid)}</cbc:PrepaidAmount>` : ''}
    <cbc:PayableAmount ${E}>${amt(c.payable)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>${c.lines.map((l, i) => `
  <cac:${R}Line>
    <cbc:ID>${i + 1}</cbc:ID>
    <cbc:${cn ? 'Credited' : 'Invoiced'}Quantity unitCode="${UNITS[l.u] || 'H87'}">${qty(l.q)}</cbc:${cn ? 'Credited' : 'Invoiced'}Quantity>
    <cbc:LineExtensionAmount ${E}>${amt(l.net)}</cbc:LineExtensionAmount>
    <cac:Item>${l.desc ? `
      <cbc:Description>${x(l.desc)}</cbc:Description>` : ''}
      <cbc:Name>${x(l.t)}</cbc:Name>
      <cac:ClassifiedTaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>${+l.vat}</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price><cbc:PriceAmount ${E}>${amt(l.p)}</cbc:PriceAmount></cac:Price>
  </cac:${R}Line>`).join('')}
</ubl:${R}>
`;
}

root.ERechnung = { r2, calc, check, xml, UNITS, VAT_RATES, TYPE };
})(typeof window !== 'undefined' ? window : globalThis);
