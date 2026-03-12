/**
 * order controller
 */

import { factories } from '@strapi/strapi'

export default factories.createCoreController('api::order.order', ({ strapi }) => ({
    async recent(ctx) {
        try {
            // i added pagination params here because the task asks for 10 orders per page
            const page = parseInt(ctx.query.page as string) || 1;
            const pageSize = parseInt(ctx.query.pageSize as string) || 10;
            const offset = (page - 1) * pageSize; // this tells the db how many rows to skip

            const now = new Date();
            const fortyEightHoursAgo = new Date(now.getTime() - (48 * 60 * 60 * 1000));

            // i moved the where into its own variable because i need the same filter for count() and findMany()
            // i also added publishedAt filter because strapi v5 stores both draft and published rows
            // in the same table, and db.query returns everything — without this we'd get duplicates
            const where = {
                publishedAt: { $notNull: true },
                createdAt: {
                    $gte: fortyEightHoursAgo.toISOString(),
                },
                order_status: {
                    $ne: 'timeout'
                }
            };

            // i added this to get the total number of matching orders, needed to calculate how many pages there are
            const total = await strapi.db.query('api::order.order').count({ where });

            const entries = await strapi.db.query('api::order.order').findMany({
                where,
                orderBy: { createdAt: 'DESC' },
                limit: pageSize, // i added limit so we only get 10 results instead of everything
                offset: offset, // i added offset to skip previous pages
            });

            // i changed the return to include pagination metadata so the frontend can display page numbers
            return {
                data: entries,
                meta: {
                    pagination: {
                        page,
                        pageSize,
                        pageCount: Math.ceil(total / pageSize),
                        total,
                    }
                }
            };
        } catch (err) {
            ctx.throw(500, err);
        }
    },

    async history(ctx) {
        try {
            // same pagination logic as recent, just copy pasted and adapted
            const page = parseInt(ctx.query.page as string) || 1;
            const pageSize = parseInt(ctx.query.pageSize as string) || 10;
            const offset = (page - 1) * pageSize;

            const now = new Date();
            const fortyEightHoursAgo = new Date(now.getTime() - (48 * 60 * 60 * 1000));

            // same idea, extracted where so i can reuse it for count
            // same publishedAt filter as recent — strapi v5 draft/publish thing
            const where = {
                publishedAt: { $notNull: true },
                createdAt: {
                    $lt: fortyEightHoursAgo.toISOString(),
                },
                order_status: {
                    $ne: 'timeout'
                }
            };

            const total = await strapi.db.query('api::order.order').count({ where });

            const entries = await strapi.db.query('api::order.order').findMany({
                where,
                orderBy: { createdAt: 'DESC' },
                limit: pageSize,
                offset: offset,
            });

            return {
                data: entries,
                meta: {
                    pagination: {
                        page,
                        pageSize,
                        pageCount: Math.ceil(total / pageSize),
                        total,
                    }
                }
            };
        } catch (err) {
            ctx.throw(500, err);
        }
    },

    async createFromCart(ctx) {
        try {
            const userId = ctx.state.user.id;
            const order = await strapi.service('api::cart.cart').createOrderFromCart(userId);
            return { data: order };
        } catch (error) {
            return ctx.badRequest(error.message);
        }
    }
}));
