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
  critAir?: string;
  contractId?: string;
  driverId?: string;
}
