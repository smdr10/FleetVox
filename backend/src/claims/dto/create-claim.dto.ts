export class CreateClaimDto {
  vehicleId: string;
  driverId?: string;
  claimDate: string;
  type: string;
  description?: string;
  location?: string;
  isDriverResponsible?: boolean;
  thirdPartyInvolved?: boolean;
  policeReportNumber?: string;
  insurerName?: string;
  insuranceContractNumber?: string;
  insuranceStartDate?: string;
  insuranceEndDate?: string;
  estimatedCost?: number;
  deductible?: number;
  attachmentUrl?: string;
}
