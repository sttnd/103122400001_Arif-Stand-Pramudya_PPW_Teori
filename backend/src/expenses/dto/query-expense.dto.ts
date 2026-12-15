import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { EXPENSE_CATEGORIES, ExpenseCategory } from '../expense.entity';

export class QueryExpenseDto {
  @IsOptional()
  @IsIn(EXPENSE_CATEGORIES, { message: 'Kategori filter tidak valid.' })
  category?: ExpenseCategory;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
