import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiTags, ApiBearerAuth, ApiOperation, ApiParam, ApiQuery,
} from '@nestjs/swagger';
import { Role, User } from '@prisma/client';
import { InvoicesService } from './invoices.service';
import { GenerateInvoiceDto } from './dto/generate-invoice.dto';
import { CreateCreditNoteDto } from './dto/create-credit-note.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

type RequestingUser = Pick<User, 'id' | 'email' | 'role'> & { companyId: string };

@ApiTags('invoices')
@ApiBearerAuth()
@Controller('invoices')
@UseGuards(JwtAuthGuard)
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  // ── PHASE 1 ──────────────────────────────────────────────────────────────

  @Get()
  @ApiOperation({ summary: 'Liste toutes les factures de la company' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  findAll(@CurrentUser() user: RequestingUser) {
    return this.invoicesService.findAll(user);
  }

  @Post('generate')
  @ApiOperation({ summary: 'Génère une facture brouillon (DRAFT) pour le mois/année' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  generate(@Body() dto: GenerateInvoiceDto, @CurrentUser() user: RequestingUser) {
    return this.invoicesService.generate(dto, user);
  }

  // ── PHASE 2-A : TCO ──────────────────────────────────────────────────────

  @Get('tco/:vehicleId')
  @ApiOperation({ summary: 'TCO par véhicule sur une période (from/to YYYY-MM-DD)' })
  @ApiParam({ name: 'vehicleId', type: String })
  @ApiQuery({ name: 'from', required: true, example: '2026-01-01' })
  @ApiQuery({ name: 'to',   required: true, example: '2026-12-31' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  getTco(
    @Param('vehicleId') vehicleId: string,
    @Query('from') from: string,
    @Query('to')   to:   string,
    @CurrentUser() user: RequestingUser,
  ) {
    const now = new Date();
    const defaultFrom = `${now.getFullYear()}-01-01`;
    const defaultTo   = `${now.getFullYear()}-12-31`;
    return this.invoicesService.getTco(vehicleId, from ?? defaultFrom, to ?? defaultTo, user);
  }

  // ── PHASE 2-B : ANOMALIES ────────────────────────────────────────────────

  @Get('anomalies')
  @ApiOperation({ summary: 'Détecte les anomalies de facturation pour un mois/année donné' })
  @ApiQuery({ name: 'month', required: true, example: 6  })
  @ApiQuery({ name: 'year',  required: true, example: 2026 })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  getAnomalies(
    @Query('month') month: string,
    @Query('year')  year:  string,
    @CurrentUser()  user:  RequestingUser,
  ) {
    const now = new Date();
    return this.invoicesService.getAnomalies(
      parseInt(month ?? String(now.getMonth() + 1), 10),
      parseInt(year  ?? String(now.getFullYear()),  10),
      user,
    );
  }

  // ── PHASE 2-C : ÉCHÉANCIER & RELANCES ────────────────────────────────────

  @Get('schedule')
  @ApiOperation({ summary: 'Échéancier des factures ISSUED/OVERDUE avec jours restants/retard' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  getSchedule(@CurrentUser() user: RequestingUser) {
    return this.invoicesService.getSchedule(user);
  }

  @Post('check-overdue')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Passe en OVERDUE toutes les factures ISSUED échues' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  checkOverdue(@CurrentUser() user: RequestingUser) {
    return this.invoicesService.checkOverdue(user);
  }

  // ── ROUTES PARAMÉTRÉES — doivent rester APRÈS les routes statiques ────────

  @Get(':id')
  @ApiOperation({ summary: 'Détail d\'une facture avec ses lignes' })
  @ApiParam({ name: 'id', type: String })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  findOne(@Param('id') id: string, @CurrentUser() user: RequestingUser) {
    return this.invoicesService.findOne(id, user);
  }

  @Get(':id/reminder')
  @ApiOperation({ summary: 'Génère un email de relance pour une facture ISSUED/OVERDUE' })
  @ApiParam({ name: 'id', type: String })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  getReminder(@Param('id') id: string, @CurrentUser() user: RequestingUser) {
    return this.invoicesService.getReminder(id, user);
  }

  // ── PHASE 3 : FACTUR-X ───────────────────────────────────────────────────

  @Post(':id/facturx')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Génère le PDF Factur-X (PDF visuel + XML CII EN 16931 embarqué)' })
  @ApiParam({ name: 'id', type: String })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  generateFacturX(@Param('id') id: string, @CurrentUser() user: RequestingUser) {
    return this.invoicesService.generateFacturXPdf(id, user);
  }

  @Get(':id/facturx-xml')
  @ApiOperation({ summary: 'Génère (ou retoune) uniquement le XML CII EN 16931' })
  @ApiParam({ name: 'id', type: String })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  generateFacturXXml(@Param('id') id: string, @CurrentUser() user: RequestingUser) {
    return this.invoicesService.generateFacturXXml(id, user);
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Télécharge le PDF Factur-X (généré si absent)' })
  @ApiParam({ name: 'id', type: String })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  async download(
    @Param('id') id: string,
    @CurrentUser() user: RequestingUser,
    @Res() res: Response,
  ) {
    const { pdfPath, filename } = await this.invoicesService.downloadFacturX(id, user);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.sendFile(pdfPath);
  }

  @Post(':id/issue')
  @ApiOperation({ summary: 'Émet la facture : DRAFT → ISSUED (fige issueDate + dueDate)' })
  @ApiParam({ name: 'id', type: String })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  issue(@Param('id') id: string, @CurrentUser() user: RequestingUser) {
    return this.invoicesService.issue(id, user);
  }

  @Patch(':id/mark-paid')
  @ApiOperation({ summary: 'Marque la facture comme PAID' })
  @ApiParam({ name: 'id', type: String })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  markPaid(@Param('id') id: string, @CurrentUser() user: RequestingUser) {
    return this.invoicesService.markPaid(id, user);
  }

  @Post(':id/credit-note')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Génère un avoir (note de crédit) sur une facture ISSUED/PAID/OVERDUE' })
  @ApiParam({ name: 'id', type: String })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  createCreditNote(
    @Param('id') id: string,
    @Body() dto: CreateCreditNoteDto,
    @CurrentUser() user: RequestingUser,
  ) {
    return this.invoicesService.createCreditNote(id, dto, user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Supprime un brouillon (DRAFT uniquement)' })
  @ApiParam({ name: 'id', type: String })
  @HttpCode(HttpStatus.OK)
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  remove(@Param('id') id: string, @CurrentUser() user: RequestingUser) {
    return this.invoicesService.remove(id, user);
  }
}
