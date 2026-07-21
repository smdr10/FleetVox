export class CreateDriverEventDto {
  driverId: string;
  title: string;
  description?: string;
  startAt: string;
  endAt?: string;
  location?: string;
}
