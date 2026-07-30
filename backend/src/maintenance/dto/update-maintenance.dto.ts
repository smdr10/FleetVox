import { MaintenanceStatus } from '@prisma/client';

export class UpdateMaintenanceDto {
  status?: MaintenanceStatus;
  label?: string;
  description?: string;
  mileageAtService?: number;
  garageName?: string;
  garageAddress?: string;
  scheduledAt?: string;
  completedAt?: string;
  laborCost?: number;
  partsCost?: number;
  totalCost?: number;
  attachmentUrl?: string;
}
