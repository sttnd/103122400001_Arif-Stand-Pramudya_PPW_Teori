import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ParseExpenseDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Teks pengeluaran harus berupa string.' })
  @IsNotEmpty({ message: 'Teks pengeluaran wajib diisi.' })
  @MinLength(3, { message: 'Teks pengeluaran minimal 3 karakter.' })
  @MaxLength(500, { message: 'Teks pengeluaran maksimal 500 karakter.' })
  text: string;
}
