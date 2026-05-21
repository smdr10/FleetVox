export class UpdateClaimDto {
  status?: string;
  description?: string;
  location?: string;
  insurerName?: string;
  claimReference?: string;
  estimatedCost?: number;
  settledAmount?: number;
  deductible?: number;
  isDriverResponsible?: boolean;
  thirdPartyInvolved?: boolean;
  policeReportNumber?: string;
}
