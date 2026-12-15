import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { QueryExpenseDto } from './dto/query-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { Expense } from './expense.entity';

@Injectable()
export class ExpensesService {
  constructor(
    @InjectRepository(Expense)
    private readonly expensesRepository: Repository<Expense>,
  ) {}

  async findAllByUser(userId: string, query: QueryExpenseDto) {
    // Parameterized query via TypeORM QueryBuilder (aman dari SQL Injection)
    const qb = this.expensesRepository
      .createQueryBuilder('expense')
      .where('expense.userId = :userId', { userId });

    if (query.category) {
      qb.andWhere('expense.category = :category', { category: query.category });
    }

    if (query.search?.trim()) {
      const searchPattern = `%${query.search.trim()}%`;
      qb.andWhere(
        "(LOWER(expense.title) LIKE LOWER(:search) OR LOWER(COALESCE(expense.notes, '')) LIKE LOWER(:search))",
        { search: searchPattern },
      );
    }

    const items = await qb
      .orderBy('expense.date', 'DESC')
      .addOrderBy('expense.createdAt', 'DESC')
      .getMany();

    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
    const byCategory: Record<string, number> = {};
    for (const item of items) {
      byCategory[item.category] = (byCategory[item.category] ?? 0) + item.amount;
    }

    return {
      items,
      summary: {
        totalAmount,
        count: items.length,
        byCategory,
      },
    };
  }

  async create(userId: string, dto: CreateExpenseDto): Promise<Expense> {
    const expense = this.expensesRepository.create({
      title: dto.title.trim(),
      amount: dto.amount,
      category: dto.category,
      date: dto.date,
      notes: dto.notes?.trim() || null,
      userId,
    });
    return this.expensesRepository.save(expense);
  }

  async findOneOwned(id: string, userId: string): Promise<Expense> {
    const expense = await this.expensesRepository.findOne({
      where: { id, userId },
    });
    if (!expense) {
      throw new NotFoundException('Catatan pengeluaran tidak ditemukan.');
    }
    return expense;
  }

  async update(
    id: string,
    userId: string,
    dto: UpdateExpenseDto,
  ): Promise<Expense> {
    const expense = await this.findOneOwned(id, userId);

    if (dto.title !== undefined) expense.title = dto.title.trim();
    if (dto.amount !== undefined) expense.amount = dto.amount;
    if (dto.category !== undefined) expense.category = dto.category;
    if (dto.date !== undefined) expense.date = dto.date;
    if (dto.notes !== undefined) {
      expense.notes = dto.notes ? dto.notes.trim() : null;
    }

    return this.expensesRepository.save(expense);
  }

  async remove(id: string, userId: string): Promise<{ deleted: true; id: string }> {
    const expense = await this.findOneOwned(id, userId);
    await this.expensesRepository.remove(expense);
    return { deleted: true, id };
  }
}
