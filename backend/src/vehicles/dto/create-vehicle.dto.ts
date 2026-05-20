import { VehicleType, FuelType, AcquisitionType } from '@prisma/client';

export class CreateVehicleDto {
  licensePlate: string;
  vin: string;
  brand: string;
  model: string;
  year: number;
  vehicleType: VehicleType;
  fuelType: FuelType;
  acquisitionType: AcquisitionType;
  color?: string;
  acquisitionDate?: string;
  purchasePrice?: number;
  residualValue?: number;
  mileageCurrent?: number;
  critAir?: string;
  contractId?: string;
  ctExpiry?: string;
  insuranceExpiry?: string;
  driverId?: string;
}
