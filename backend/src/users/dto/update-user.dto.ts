import { Role } from '@prisma/client';

export class UpdateUserDto {
  firstName?: string;
  lastName?: string;
  email?: string;
  avatar?: string;
  role?: Role;
}
