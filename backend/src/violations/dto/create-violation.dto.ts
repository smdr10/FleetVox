export class CreateViolationDto {
  vehicleId: string;
  driverId?: string;
  violationDate: string;
  type: string;
  description?: string;
  location?: string;
  amount: number;
  pointsLost?: number;
  drivingScoreImpact?: number;
  attachmentUrl?: string;
}
