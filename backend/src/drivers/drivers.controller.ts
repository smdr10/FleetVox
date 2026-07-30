import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query,
  HttpCode, HttpStatus, UseGuards, UseInterceptors, UploadedFiles, BadRequestException,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as path from 'path';
import * as fs from 'fs';
import { DriversService } from './drivers.service';
import { CreateDriverDto } from './dto/create-driver.dto';
import { UpdateDriverDto } from './dto/update-driver.dto';
import { InviteDriverDto } from './dto/invite-driver.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@Controller('drivers')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.FLEET_MANAGER)
export class DriversController {
  constructor(private readonly driversService: DriversService) {}

  @Get()
  findAll(@CurrentUser() user: any, @Query('status') status?: string) {
    return this.driversService.findAll(user, status);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.driversService.findOne(id, user);
  }

  // Dashboard conducteur — DRIVER uniquement, doit être AVANT les routes paramétrées
  @Get('me/dashboard')
  @Roles(Role.DRIVER)
  getMyDashboard(@CurrentUser() user: any) {
    return this.driversService.getMyDashboard(user);
  }

  // Nouveau flux Phase 3 — créer User + Driver + envoyer invitation par email
  // Doit être AVANT toute route @Post(':id/...') pour éviter tout conflit de routage
  @Post('invite')
  @Roles(Role.FLEET_MANAGER)
  inviteByEmail(@Body() dto: InviteDriverDto, @CurrentUser() user: any) {
    return this.driversService.inviteByEmail(dto, user);
  }

  @Post()
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  create(@Body() dto: CreateDriverDto, @CurrentUser() user: any) {
    return this.driversService.create(dto, user);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  update(@Param('id') id: string, @Body() dto: UpdateDriverDto, @CurrentUser() user: any) {
    return this.driversService.update(id, dto, user);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.driversService.remove(id, user);
  }

  // Ancien flux (DriverInvitation model) — conservé pour compatibilité
  @Post(':id/invite')
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  inviteDriver(@Param('id') id: string, @CurrentUser() user: any) {
    return this.driversService.inviteDriver(id, user);
  }

  // Renvoi invitation Phase 3 (User.invitationToken)
  @Post(':id/resend-invitation')
  @Roles(Role.FLEET_MANAGER)
  @HttpCode(HttpStatus.OK)
  resendInvitation(@Param('id') id: string, @CurrentUser() user: any) {
    return this.driversService.resendInvitation(id, user);
  }

  @Post(':id/documents')
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'identityDoc', maxCount: 1 },
        { name: 'licenseDoc',  maxCount: 1 },
      ],
      {
        storage: diskStorage({
          destination: (req, _file, cb) => {
            const driverId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const dir = path.join(process.cwd(), 'uploads', 'drivers', driverId);
            fs.mkdirSync(dir, { recursive: true });
            cb(null, dir);
          },
          filename: (_req, file, cb) => {
            const ext = path.extname(file.originalname).toLowerCase();
            cb(null, `${file.fieldname}${ext}`);
          },
        }),
        fileFilter: (_req, file, cb) => {
          const allowed = ['.pdf', '.jpg', '.jpeg', '.png'];
          const ext = path.extname(file.originalname).toLowerCase();
          if (allowed.includes(ext)) cb(null, true);
          else cb(new BadRequestException(`Format non autorisé : ${ext}`), false);
        },
        limits: { fileSize: 10 * 1024 * 1024 },
      },
    ),
  )
  uploadDocuments(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @UploadedFiles()
    files: {
      identityDoc?: Express.Multer.File[];
      licenseDoc?:  Express.Multer.File[];
    },
  ) {
    return this.driversService.updateDocumentUrls(id, user, {
      identityDocUrl: files.identityDoc?.[0] ? `/api/uploads/drivers/${id}/${files.identityDoc[0].filename}` : undefined,
      licenseDocUrl:  files.licenseDoc?.[0]  ? `/api/uploads/drivers/${id}/${files.licenseDoc[0].filename}`  : undefined,
    });
  }
}
