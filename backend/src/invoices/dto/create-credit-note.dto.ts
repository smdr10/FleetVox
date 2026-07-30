import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreditNoteLineDto {
  @ApiProperty({ description: 'ID de la ligne de la facture originale' })
  originalLineId!: string;

  @ApiPropertyOptional({ description: 'Quantité à créditer (défaut = quantité originale)' })
  quantity?: number;
}

export class CreateCreditNoteDto {
  @ApiProperty({ type: [CreditNoteLineDto], description: 'Lignes à créditer' })
  lines!: CreditNoteLineDto[];

  @ApiPropertyOptional({ example: 'Annulation partielle de prestation' })
  motif?: string;
}
