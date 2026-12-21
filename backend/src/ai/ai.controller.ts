import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AiService, ParseExpenseResponse } from './ai.service';
import { ParseExpenseDto } from './dto/parse-expense.dto';

@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  // Rate limit ketat untuk mitigasi OWASP LLM10 (Unbounded Consumption): maks 10 req/menit per IP
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('parse-expense')
  parseExpense(@Body() dto: ParseExpenseDto): Promise<ParseExpenseResponse> {
    return this.aiService.parseExpense(dto.text);
  }
}
