import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpsertInspectionDto {
  @ApiPropertyOptional() depAt?: string;
  @ApiPropertyOptional() depKm?: number;
  @ApiPropertyOptional() depInteriorClean?: string;
  @ApiPropertyOptional() depExteriorClean?: string;
  @ApiPropertyOptional() depFuelLevel?: string;
  @ApiPropertyOptional() depTireState?: string;
  @ApiPropertyOptional() depTireCount?: number;
  @ApiPropertyOptional() depSpareWheel?: boolean;
  @ApiPropertyOptional() depDocKeys?: boolean;
  @ApiPropertyOptional() depDocRegistration?: boolean;
  @ApiPropertyOptional() depDocInsurance?: boolean;
  @ApiPropertyOptional() depDocAccidentReport?: boolean;
  @ApiPropertyOptional() depDocServiceBook?: boolean;
  @ApiPropertyOptional() depDocManual?: boolean;
  @ApiPropertyOptional() depEquipGps?: boolean;
  @ApiPropertyOptional() depEquipVest?: boolean;
  @ApiPropertyOptional() depEquipJack?: boolean;
  @ApiPropertyOptional() depEquipScraper?: boolean;
  @ApiPropertyOptional() depObservations?: string;
  @ApiPropertyOptional() depSignature?: string;
  @ApiPropertyOptional() depDamages?: Record<string, string>;

  @ApiPropertyOptional() retAt?: string;
  @ApiPropertyOptional() retKm?: number;
  @ApiPropertyOptional() retInteriorClean?: string;
  @ApiPropertyOptional() retExteriorClean?: string;
  @ApiPropertyOptional() retFuelLevel?: string;
  @ApiPropertyOptional() retTireState?: string;
  @ApiPropertyOptional() retTireCount?: number;
  @ApiPropertyOptional() retSpareWheel?: boolean;
  @ApiPropertyOptional() retDocKeys?: boolean;
  @ApiPropertyOptional() retDocRegistration?: boolean;
  @ApiPropertyOptional() retDocInsurance?: boolean;
  @ApiPropertyOptional() retDocAccidentReport?: boolean;
  @ApiPropertyOptional() retDocServiceBook?: boolean;
  @ApiPropertyOptional() retDocManual?: boolean;
  @ApiPropertyOptional() retEquipGps?: boolean;
  @ApiPropertyOptional() retEquipVest?: boolean;
  @ApiPropertyOptional() retEquipJack?: boolean;
  @ApiPropertyOptional() retEquipScraper?: boolean;
  @ApiPropertyOptional() retObservations?: string;
  @ApiPropertyOptional() retSignature?: string;
  @ApiPropertyOptional() retDamages?: Record<string, string>;
}
