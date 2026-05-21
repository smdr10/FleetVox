export class UpdateFuelDto {
  fueledAt?: string;
  fuelType?: string;
  quantityLiters?: number;
  pricePerLiter?: number;
  totalCost?: number;
  mileageAtFuel?: number;
  stationName?: string;
  stationAddress?: string;
  isAnomaly?: boolean;
  anomalyReason?: string;
  anomalyScore?: number;
}
