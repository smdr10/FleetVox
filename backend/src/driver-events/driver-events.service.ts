import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDriverEventDto } from './dto/create-driver-event.dto';
import { Role } from '@prisma/client';

const EVENT_SELECT = {
  id: true,
  driverId: true,
  companyId: true,
  title: true,
  description: true,
  startAt: true,
  endAt: true,
  location: true,
  createdBy: true,
  createdAt: true,
  driver: { select: { id: true, firstName: true, lastName: true } },
};

@Injectable()
export class DriverEventsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(requester: any) {
    if (requester.role === Role.DRIVER) {
      const driver = await this.prisma.driver.findFirst({
        where: { userId: requester.id, companyId: requester.companyId },
      });
      if (!driver) return [];
      return this.prisma.driverEvent.findMany({
        where: { driverId: driver.id },
        select: EVENT_SELECT,
        orderBy: { startAt: 'asc' },
      });
    }

    return this.prisma.driverEvent.findMany({
      where: { companyId: requester.companyId },
      select: EVENT_SELECT,
      orderBy: { startAt: 'asc' },
    });
  }

  async create(dto: CreateDriverEventDto, requester: any) {
    const driver = await this.prisma.driver.findFirst({
      where: { id: dto.driverId, companyId: requester.companyId },
    });
    if (!driver) throw new NotFoundException('Conducteur introuvable');

    const { startAt, endAt, ...rest } = dto;
    return this.prisma.driverEvent.create({
      data: {
        ...rest,
        companyId: requester.companyId,
        createdBy: requester.id,
        startAt:   new Date(startAt),
        endAt:     endAt ? new Date(endAt) : null,
      },
      select: EVENT_SELECT,
    });
  }

  async remove(id: string, requester: any) {
    const event = await this.prisma.driverEvent.findFirst({
      where: { id, companyId: requester.companyId },
    });
    if (!event) throw new NotFoundException('Événement introuvable');
    await this.prisma.driverEvent.delete({ where: { id } });
  }
}
