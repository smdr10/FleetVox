export class UpdateClaimDto {
  status?: string;
  description?: string;
  location?: string;
  insurerName?: string;
  insuranceContractNumber?: string;
  insuranceStartDate?: string;
  insuranceEndDate?: string;
  claimReference?: string;
  attachmentUrl?: string;
  estimatedCost?: number;
  settledAmount?: number;
  deductible?: number;
  isDriverResponsible?: boolean;
  thirdPartyInvolved?: boolean;
  policeReportNumber?: string;
}
