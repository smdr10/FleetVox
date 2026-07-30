export class InviteDriverDto {
  // Champs obligatoires (créent le User + Driver)
  email!:     string;
  firstName!: string;
  lastName!:  string;

  // Champs optionnels du profil Driver
  phone?:               string;
  birthDate?:           string;
  licenseNumber?:       string;
  licenseCategory?:     string;
  licenseIssuedAt?:     string;
  licenseIssuedCountry?: string;
  licenseExpiresAt?:    string;
  licensePoints?:       number;
  hasAdr?:              boolean;
  hasFimo?:             boolean;
  hasFcos?:             boolean;
  employmentType?:      string;
}
