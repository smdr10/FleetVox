import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFiles,
  BadRequestException,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as path from 'path';
import * as fs from 'fs';
import { Role, VehicleStatus, User } from '@prisma/client';
import { VehiclesService } from './vehicles.service';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

type RequestingUser = Pick<User, 'id' | 'email' | 'role'> & { companyId: string };

@Controller('vehicles')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.FLEET_MANAGER)
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @Get()
  findAll(
    @CurrentUser() user: RequestingUser,
    @Query('status') status?: VehicleStatus,
  ) {
    return this.vehiclesService.findAll(user, status);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: RequestingUser) {
    return this.vehiclesService.findOne(id, user);
  }

  @Post()
  create(@Body() dto: CreateVehicleDto, @CurrentUser() user: RequestingUser) {
    return this.vehiclesService.create(dto, user);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateVehicleDto,
    @CurrentUser() user: RequestingUser,
  ) {
    return this.vehiclesService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.FLEET_MANAGER)
  @HttpCode(HttpStatus.OK)
  remove(@Param('id') id: string, @CurrentUser() user: RequestingUser) {
    return this.vehiclesService.remove(id, user);
  }

  @Post(':id/documents')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'carteGrise', maxCount: 1 },
        { name: 'controleTechnique', maxCount: 1 },
        { name: 'assurance', maxCount: 1 },
      ],
      {
        storage: diskStorage({
          destination: (req, _file, cb) => {
            const vehicleId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
            const dir = path.join(process.cwd(), 'uploads', 'vehicles', vehicleId);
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
    @CurrentUser() user: RequestingUser,
    @UploadedFiles()
    files: {
      carteGrise?: Express.Multer.File[];
      controleTechnique?: Express.Multer.File[];
      assurance?: Express.Multer.File[];
    },
  ) {
    return this.vehiclesService.updateDocumentUrls(id, user, {
      carteGriseUrl:        files.carteGrise?.[0]        ? `/api/uploads/vehicles/${id}/${files.carteGrise[0].filename}`        : undefined,
      controleTechniqueUrl: files.controleTechnique?.[0] ? `/api/uploads/vehicles/${id}/${files.controleTechnique[0].filename}` : undefined,
      assuranceUrl:         files.assurance?.[0]         ? `/api/uploads/vehicles/${id}/${files.assurance[0].filename}`         : undefined,
    });
  }
}
