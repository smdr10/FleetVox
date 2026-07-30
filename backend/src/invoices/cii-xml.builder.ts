/**
 * Génère un XML Factur-X EN 16931 (syntaxe UN/CEFACT CII).
 * Conforme aux règles schématron CEN EN 16931-3-3.
 */

const esc = (s: string | null | undefined): string =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const fmt2 = (n: number): string => n.toFixed(2);

/** Format 102 = AAAAMMJJ */
const fmt102 = (d: Date): string =>
  `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;

/** Parse "Rue X, Ville, Pays" — le pays est toujours le dernier segment */
function parseAddr(addr: string): { street: string; city: string; countryName: string } {
  const parts = addr.split(', ').map(p => p.trim()).filter(Boolean);
  if (parts.length >= 3)
    return { street: parts.slice(0, -2).join(', '), city: parts[parts.length - 2], countryName: parts[parts.length - 1] };
  if (parts.length === 2)
    return { street: '', city: parts[0], countryName: parts[1] };
  return { street: addr, city: '', countryName: 'France' };
}

const CC: Record<string, string> = {
  'france': 'FR', 'allemagne': 'DE', 'germany': 'DE',
  'espagne': 'ES', 'spain': 'ES', 'italie': 'IT', 'italy': 'IT',
  'belgique': 'BE', 'belgium': 'BE', 'suisse': 'CH', 'switzerland': 'CH',
  'luxembourg': 'LU', 'pays-bas': 'NL', 'netherlands': 'NL',
  'portugal': 'PT', 'pologne': 'PL', 'poland': 'PL',
  'royaume-uni': 'GB', 'united kingdom': 'GB',
};

const countryCode = (name: string): string =>
  CC[name.toLowerCase()] ?? (name.length === 2 ? name.toUpperCase() : 'FR');

// ─── Types (on accepte any depuis le service pour éviter une dépendance circulaire) ─

export interface FacturXInvoice {
  invoiceNumber:   string;
  issueDate:       Date | null;
  dueDate:         Date | null;
  issuerName:      string;
  issuerAddress:   string;
  issuerSiret:     string;
  issuerVatNumber: string;
  clientName:      string;
  clientAddress:   string;
  clientSiret?:    string | null;
  clientVatNumber?: string | null;
  totalHT:  number;
  totalVAT: number;
  totalTTC: number;
  lines: Array<{
    description:  string;
    quantity:     number;
    unitPriceHT:  number;
    vatRate:      number;
    lineHT:       number;
    lineVAT:      number;
    lineTTC:      number;
  }>;
}

// ─── Builder principal ──────────────────────────────────────────────────────

export function buildCiiXml(inv: FacturXInvoice): string {
  const issueDate = inv.issueDate ? new Date(inv.issueDate) : new Date();
  const dueDate   = inv.dueDate   ? new Date(inv.dueDate)   : null;

  const sellerAddr = parseAddr(inv.issuerAddress ?? '');
  const buyerAddr  = parseAddr(inv.clientAddress  ?? '');

  const sellerCC = countryCode(sellerAddr.countryName);
  const buyerCC  = countryCode(buyerAddr.countryName);

  // ── Ventilation TVA par taux ──────────────────────────────────────────────
  const vatMap: Record<string, { basis: number; tax: number }> = {};
  for (const l of inv.lines) {
    const k = String(l.vatRate);
    if (!vatMap[k]) vatMap[k] = { basis: 0, tax: 0 };
    vatMap[k].basis += l.lineHT;
    vatMap[k].tax   += l.lineVAT;
  }
  for (const k of Object.keys(vatMap)) {
    vatMap[k].basis = Math.round(vatMap[k].basis * 100) / 100;
    vatMap[k].tax   = Math.round(vatMap[k].tax   * 100) / 100;
  }

  // ── Blocs VAT header (ApplicableTradeTax) ─────────────────────────────────
  const vatBlocks = Object.entries(vatMap).map(([rate, { basis, tax }]) => `
    <ram:ApplicableTradeTax>
      <ram:CalculatedAmount>${fmt2(tax)}</ram:CalculatedAmount>
      <ram:TypeCode>VAT</ram:TypeCode>
      <ram:BasisAmount>${fmt2(basis)}</ram:BasisAmount>
      <ram:CategoryCode>S</ram:CategoryCode>
      <ram:RateApplicablePercent>${rate}</ram:RateApplicablePercent>
    </ram:ApplicableTradeTax>`).join('');

  // ── Lignes (IncludedSupplyChainTradeLineItem) ─────────────────────────────
  // BR-22 : LineTotalAmount = BilledQuantity × ChargeAmount
  // On pose BilledQuantity=1 et ChargeAmount=lineHT (montant net proraté)
  // La description porte déjà l'information du prorata.
  const lineBlocks = inv.lines.map((l, i) => `
  <ram:IncludedSupplyChainTradeLineItem>
    <ram:AssociatedDocumentLineDocument>
      <ram:LineID>${i + 1}</ram:LineID>
    </ram:AssociatedDocumentLineDocument>
    <ram:SpecifiedTradeProduct>
      <ram:Name>${esc(l.description)}</ram:Name>
    </ram:SpecifiedTradeProduct>
    <ram:SpecifiedLineTradeAgreement>
      <ram:NetPriceProductTradePrice>
        <ram:ChargeAmount>${fmt2(l.lineHT)}</ram:ChargeAmount>
      </ram:NetPriceProductTradePrice>
    </ram:SpecifiedLineTradeAgreement>
    <ram:SpecifiedLineTradeDelivery>
      <ram:BilledQuantity unitCode="C62">1</ram:BilledQuantity>
    </ram:SpecifiedLineTradeDelivery>
    <ram:SpecifiedLineTradeSettlement>
      <ram:ApplicableTradeTax>
        <ram:TypeCode>VAT</ram:TypeCode>
        <ram:CategoryCode>S</ram:CategoryCode>
        <ram:RateApplicablePercent>${l.vatRate}</ram:RateApplicablePercent>
      </ram:ApplicableTradeTax>
      <ram:SpecifiedTradeSettlementLineMonetarySummation>
        <ram:LineTotalAmount>${fmt2(l.lineHT)}</ram:LineTotalAmount>
      </ram:SpecifiedTradeSettlementLineMonetarySummation>
    </ram:SpecifiedLineTradeSettlement>
  </ram:IncludedSupplyChainTradeLineItem>`).join('');

  // ── Adresse vendeur ───────────────────────────────────────────────────────
  const sellerStreet = sellerAddr.street ? `\n        <ram:LineOne>${esc(sellerAddr.street)}</ram:LineOne>` : '';
  const sellerCity   = sellerAddr.city   ? `\n        <ram:CityName>${esc(sellerAddr.city)}</ram:CityName>` : '';

  // ── SIRET/TVA vendeur ─────────────────────────────────────────────────────
  const sellerSiret = (inv.issuerSiret ?? '').replace(/\s/g, '');
  const sellerLegal = sellerSiret
    ? `\n      <ram:SpecifiedLegalOrganization>\n        <ram:ID schemeID="0002">${esc(sellerSiret)}</ram:ID>\n      </ram:SpecifiedLegalOrganization>` : '';
  const sellerVatN  = (inv.issuerVatNumber ?? '').replace(/\s/g, '');
  const sellerTax   = sellerVatN
    ? `\n      <ram:SpecifiedTaxRegistration>\n        <ram:ID schemeID="VA">${esc(sellerVatN)}</ram:ID>\n      </ram:SpecifiedTaxRegistration>` : '';

  // ── Adresse acheteur ──────────────────────────────────────────────────────
  const buyerStreet = buyerAddr.street ? `\n        <ram:LineOne>${esc(buyerAddr.street)}</ram:LineOne>` : '';
  const buyerCity   = buyerAddr.city   ? `\n        <ram:CityName>${esc(buyerAddr.city)}</ram:CityName>` : '';

  const buyerSiret  = (inv.clientSiret  ?? '').replace(/\s/g, '');
  const buyerLegal  = buyerSiret
    ? `\n      <ram:SpecifiedLegalOrganization>\n        <ram:ID schemeID="0002">${esc(buyerSiret)}</ram:ID>\n      </ram:SpecifiedLegalOrganization>` : '';
  const buyerVatN   = (inv.clientVatNumber ?? '').replace(/\s/g, '');
  const buyerTax    = buyerVatN
    ? `\n      <ram:SpecifiedTaxRegistration>\n        <ram:ID schemeID="VA">${esc(buyerVatN)}</ram:ID>\n      </ram:SpecifiedTaxRegistration>` : '';

  // ── Échéance ──────────────────────────────────────────────────────────────
  const dueBlock = dueDate ? `
    <ram:SpecifiedTradePaymentTerms>
      <ram:DueDateDateTime>
        <udt:DateTimeString format="102">${fmt102(dueDate)}</udt:DateTimeString>
      </ram:DueDateDateTime>
    </ram:SpecifiedTradePaymentTerms>` : '';

  // ════════════════════════════════════════════════════════════════════════════
  // DOCUMENT XML
  // ════════════════════════════════════════════════════════════════════════════
  return `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice
  xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
  xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100"
  xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">

  <!-- BG-2 : Contexte — Profil EN 16931 -->
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>

  <!-- BG-1 : En-tête du document -->
  <rsm:ExchangedDocument>
    <ram:ID>${esc(inv.invoiceNumber)}</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime>
      <udt:DateTimeString format="102">${fmt102(issueDate)}</udt:DateTimeString>
    </ram:IssueDateTime>
  </rsm:ExchangedDocument>

  <rsm:SupplyChainTradeTransaction>
${lineBlocks}

    <!-- BG-4 / BG-7 : Vendeur & Acheteur -->
    <ram:ApplicableHeaderTradeAgreement>
      <ram:SellerTradeParty>
        <ram:Name>${esc(inv.issuerName)}</ram:Name>${sellerLegal}
        <ram:PostalTradeAddress>${sellerStreet}${sellerCity}
          <ram:CountryID>${sellerCC}</ram:CountryID>
        </ram:PostalTradeAddress>${sellerTax}
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>${esc(inv.clientName)}</ram:Name>${buyerLegal}
        <ram:PostalTradeAddress>${buyerStreet}${buyerCity}
          <ram:CountryID>${buyerCC}</ram:CountryID>
        </ram:PostalTradeAddress>${buyerTax}
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>

    <!-- Livraison (obligatoire, peut être vide) -->
    <ram:ApplicableHeaderTradeDelivery/>

    <!-- BG-19 : Règlement, TVA, échéance, totaux -->
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
${vatBlocks}${dueBlock}
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>${fmt2(inv.totalHT)}</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>${fmt2(inv.totalHT)}</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="EUR">${fmt2(inv.totalVAT)}</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>${fmt2(inv.totalTTC)}</ram:GrandTotalAmount>
        <ram:DuePayableAmount>${fmt2(inv.totalTTC)}</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>

  </rsm:SupplyChainTradeTransaction>

</rsm:CrossIndustryInvoice>
`;
}
