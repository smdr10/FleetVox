export class UpdateViolationDto {
  status?: string;
  amount?: number;
  description?: string;
  location?: string;
  pointsLost?: number;
  paidAt?: string;
  paidBy?: string;
  drivingScoreImpact?: number;
  attachmentUrl?: string;
}
