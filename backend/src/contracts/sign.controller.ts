import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { ContractsService } from './contracts.service';

// Endpoints publics — pas de JwtAuthGuard
@Controller('sign')
export class SignController {
  constructor(private readonly contractsService: ContractsService) {}

  @Get(':token')
  getSignPageData(@Param('token') token: string) {
    return this.contractsService.getSignPageData(token);
  }

  @Post(':token')
  signPartyB(
    @Param('token') token: string,
    @Body('signatureData') signatureData: string,
  ) {
    return this.contractsService.signPartyB(token, signatureData);
  }
}
