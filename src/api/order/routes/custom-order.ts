// i created this file because strapi only generates default CRUD routes (find, findOne, create, etc.)
// without this, there's no way to reach the custom recent and history endpoints i built in the controller

export default {
    routes: [
        {
            method: 'GET',
            path: '/orders/recent',
            handler: 'order.recent', // this points to the recent() method in order controller
            config: {
                policies: [],
                middlewares: [],
            },
        },
        {
            method: 'GET',
            path: '/orders/history',
            handler: 'order.history', // same thing, maps to history() in the controller
            config: {
                policies: [],
                middlewares: [],
            },
        },
    ],
};
