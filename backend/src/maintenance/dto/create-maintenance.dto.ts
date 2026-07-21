import { MaintenanceType } from '@prisma/client';

export class CreateMaintenanceDto {
  vehicleId: string;
  driverId?: string;
  type: MaintenanceType;
  label: string;
  description?: string;
  mileageAtService?: number;
  garageName?: string;
  garageAddress?: string;
  scheduledAt?: string;
  laborCost?: number;
  partsCost?: number;
  totalCost?: number;
  aiPredicted?: boolean;
  aiRiskScore?: number;
  aiPredictedPart?: string;
  attachmentUrl?: string;
}
