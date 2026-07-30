import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InvoiceLineInputDto {
  @ApiProperty({ example: 'Location de véhicule — VTC Berline' })
  description!: string;

  @ApiProperty({ example: 1 })
  quantity!: number;

  @ApiProperty({ example: 800 })
  unitPriceHT!: number;

  @ApiProperty({ example: 20, description: 'Taux TVA en %' })
  vatRate!: number;

  @ApiPropertyOptional()
  vehicleId?: string;
}

export class GenerateInvoiceDto {
  @ApiProperty({ example: 6, description: 'Mois de facturation (1-12)' })
  month!: number;

  @ApiProperty({ example: 2026, description: 'Année de facturation' })
  year!: number;

  @ApiProperty({ example: 'ACME Transport SARL' })
  clientName!: string;

  @ApiProperty({ example: '12 rue de la Paix, 75001 Paris' })
  clientAddress!: string;

  @ApiPropertyOptional({ example: '12345678901234' })
  clientSiret?: string;

  @ApiPropertyOptional({ example: 'FR12345678901' })
  clientVatNumber?: string;

  @ApiPropertyOptional({ example: 'comptabilite@acme.fr' })
  clientEmail?: string;

  @ApiPropertyOptional({ example: 20, description: 'Taux de TVA en % pour le mode auto (défaut 20)' })
  vatRate?: number;

  @ApiPropertyOptional({ example: 30, description: 'Délai de paiement en jours (défaut 30)' })
  paymentDays?: number;

  @ApiPropertyOptional({
    description: 'Lignes manuelles. Si fourni et non vide, le mode automatique (véhicules) est ignoré.',
    type: [InvoiceLineInputDto],
  })
  customLines?: InvoiceLineInputDto[];
}
