import { Controller, Get, Post, Put, Patch, Delete, Body, Param, HttpCode, Res, UseGuards, NotFoundException } from '@nestjs/common';
import { ContractsService } from './contracts.service';
import { InspectionPdfService } from './inspection-pdf.service';
import { CreateContractDto } from './dto/create-contract.dto';
import { UpdateContractDto } from './dto/update-contract.dto';
import { UpsertInspectionDto } from './dto/upsert-inspection.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@Controller('contracts')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ContractsController {
  constructor(
    private readonly contractsService: ContractsService,
    private readonly inspectionPdfService: InspectionPdfService,
  ) {}

  // ── Templates (avant :id pour éviter conflit) ──
  @Get('templates/:type')
  getTemplate(@Param('type') type: string) {
    return this.contractsService.getTemplate(type);
  }

  // ── CRUD ──
  @Get()
  findAll(@CurrentUser() user: any) {
    return this.contractsService.findAll(user);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.contractsService.findOne(id, user);
  }

  @Post()
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  create(@Body() dto: CreateContractDto, @CurrentUser() user: any) {
    return this.contractsService.create(dto, user);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  update(@Param('id') id: string, @Body() dto: UpdateContractDto, @CurrentUser() user: any) {
    return this.contractsService.update(id, dto, user);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.contractsService.remove(id, user);
  }

  // ── Signature Partie A ──
  @Post(':id/sign/party-a')
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  signPartyA(
    @Param('id') id: string,
    @Body('signatureData') signatureData: string,
    @CurrentUser() user: any,
  ) {
    return this.contractsService.signPartyA(id, signatureData, user);
  }

  // ── Envoi Partie B ──
  @Post(':id/send-to-party-b')
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  sendToPartyB(@Param('id') id: string, @CurrentUser() user: any) {
    return this.contractsService.sendToPartyB(id, user);
  }

  // ── Génération PDF manuelle ──
  @Post(':id/generate-pdf')
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  generatePdf(@Param('id') id: string, @CurrentUser() user: any) {
    return this.contractsService.generatePdf(id, user);
  }

  // ── État des lieux ──────────────────────────────────
  @Get(':id/inspection')
  getInspection(@Param('id') id: string, @CurrentUser() user: any) {
    return this.contractsService.getInspection(id, user);
  }

  @Put(':id/inspection')
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  upsertInspection(
    @Param('id') id: string,
    @Body() dto: UpsertInspectionDto,
    @CurrentUser() user: any,
  ) {
    return this.contractsService.upsertInspection(id, dto, user);
  }

  @Get(':id/inspection/pdf')
  async downloadInspectionPdf(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Res() res: any,
  ) {
    const contract = await this.contractsService.findOne(id, user);
    const insp     = await this.contractsService.getInspection(id, user);
    if (!insp) throw new NotFoundException('Aucun état des lieux pour ce contrat');

    const buffer = await this.inspectionPdfService.generate(contract, insp);
    const filename = `etat-des-lieux-${contract.contractNumber}.pdf`;

    res.set({
      'Content-Type':        'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length':      buffer.length,
    });
    res.end(buffer);
  }
}
