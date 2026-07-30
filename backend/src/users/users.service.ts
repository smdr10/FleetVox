import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { Role, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';

const USER_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  role: true,
  avatar: true,
  companyId: true,
  createdAt: true,
  updatedAt: true,
} as const;

type RequestingUser = Pick<User, 'id' | 'role'> & { companyId: string };

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(requester: RequestingUser) {
    return this.prisma.user.findMany({
      where: { companyId: requester.companyId },
      select: USER_SELECT,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, requester: RequestingUser) {
    const user = await this.prisma.user.findFirst({
      where: { id, companyId: requester.companyId },
      select: USER_SELECT,
    });
    if (!user) throw new NotFoundException('Utilisateur introuvable');
    this.assertCanAccess(id, requester);
    return user;
  }

  async update(id: string, dto: UpdateUserDto, requester: RequestingUser) {
    await this.findOne(id, requester); // existence + company check
    this.assertCanAccess(id, requester);

    if (dto.role && requester.role !== Role.ADMIN) {
      throw new ForbiddenException('Seul un administrateur peut modifier le rôle');
    }

    if (dto.email) {
      const conflict = await this.prisma.user.findFirst({
        where: { email: dto.email, NOT: { id } },
      });
      if (conflict) throw new ConflictException('Email déjà utilisé');
    }

    return this.prisma.user.update({
      where: { id },
      data: dto,
      select: USER_SELECT,
    });
  }

  async remove(id: string, requester: RequestingUser) {
    if (id === requester.id) {
      throw new ForbiddenException('Vous ne pouvez pas supprimer votre propre compte');
    }
    await this.findOne(id, requester); // existence + company check
    await this.prisma.user.delete({ where: { id } });
    return { message: 'Utilisateur supprimé' };
  }

  private assertCanAccess(targetId: string, requester: RequestingUser) {
    if (requester.role !== Role.ADMIN && requester.id !== targetId) {
      throw new ForbiddenException('Accès refusé');
    }
  }
}
