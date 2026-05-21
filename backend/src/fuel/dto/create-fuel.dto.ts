export class CreateFuelDto {
  vehicleId: string;
  driverId?: string;
  fueledAt: string;
  fuelType: string;
  quantityLiters: number;
  pricePerLiter: number;
  totalCost?: number;
  mileageAtFuel: number;
  stationName?: string;
  stationAddress?: string;
}
