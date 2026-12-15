import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { EXPENSE_CATEGORIES, ExpenseCategory } from '../expense.entity';

export class UpdateExpenseDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Judul pengeluaran tidak boleh kosong.' })
  @MaxLength(120, { message: 'Judul maksimal 120 karakter.' })
  title?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Nominal harus berupa bilangan bulat.' })
  @Min(1, { message: 'Nominal minimal Rp 1.' })
  @Max(1000000000, { message: 'Nominal terlalu besar.' })
  amount?: number;

  @IsOptional()
  @IsIn(EXPENSE_CATEGORIES, { message: 'Kategori tidak valid.' })
  category?: ExpenseCategory;

  @IsOptional()
  @IsDateString({}, { message: 'Format tanggal harus YYYY-MM-DD.' })
  date?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Catatan maksimal 500 karakter.' })
  notes?: string | null;
}
