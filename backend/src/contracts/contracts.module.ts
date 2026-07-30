import { Module } from '@nestjs/common';
import { ContractsController } from './contracts.controller';
import { SignController } from './sign.controller';
import { ContractsService } from './contracts.service';
import { ContractsPdfService } from './contracts-pdf.service';
import { InspectionPdfService } from './inspection-pdf.service';

@Module({
  controllers: [ContractsController, SignController],
  providers: [ContractsService, ContractsPdfService, InspectionPdfService],
})
export class ContractsModule {}
