export class UpdateDriverDto {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  birthDate?: string;
  licenseNumber?: string;
  licenseCategory?: string;
  licenseIssuedAt?: string;
  licenseIssuedCountry?: string;
  licenseExpiresAt?: string;
  licensePoints?: number;
  hasAdr?: boolean;
  hasFimo?: boolean;
  hasFcos?: boolean;
  status?: string;
  employmentType?: string;
  drivingScore?: number;
  drivingProfile?: string;
  userId?: string;
  vehicleId?: string | null;
}
