export class CreateContractDto {
  vehicleId: string;
  type: string;
  partyBName: string;
  partyBAddress: string;
  partyBSiret?: string;
  partyBEmail: string;
  partyBPhone?: string;
  startDate: string;
  endDate?: string;
  amount: number;
  deposit?: number;
  mileageLimit?: number;
  clauses: { id: string; titre: string; contenu: string }[];
}
