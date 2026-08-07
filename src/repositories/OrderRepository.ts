import { getRepository } from 'fireorm';
import { Order } from '../models/Order.js';

export class OrderRepository {
    private fireormRepo = getRepository(Order);

    async create(orderData: Partial<Order>): Promise<Order> {
        const order = new Order();
        Object.assign(order, orderData);
        return this.fireormRepo.create(order);
    }

    async findById(id: string): Promise<Order | null> {
        return this.fireormRepo.findById(id);
    }

    async findByTenant(tenantId: string): Promise<Order[]> {
        return this.fireormRepo.whereEqualTo('tenantId', tenantId).find();
    }

    async update(order: Order): Promise<Order> {
        return this.fireormRepo.update(order);
    }
}