import { VehicleStatus, VehicleType, FuelType, AcquisitionType } from '@prisma/client';

export class UpdateVehicleDto {
  licensePlate?: string;
  vin?: string;
  brand?: string;
  model?: string;
  year?: number;
  color?: string;
  vehicleType?: VehicleType;
  fuelType?: FuelType;
  status?: VehicleStatus;
  acquisitionType?: AcquisitionType;
  acquisitionDate?: string;
  purchasePrice?: number;
  residualValue?: number;
  mileageCurrent?: number;
  critAir?: string;
  ctExpiry?: string;
  insuranceExpiry?: string;
  aiRiskScore?: number;
  aiRiskPart?: string | null;
  contractId?: string;
  driverId?: string | null;
}
