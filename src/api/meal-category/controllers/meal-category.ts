/**
 * meal-category controller
 * 
 * i'm using the core controller here, strapi handles pagination out of the box
 * so no custom code needed — GET /api/meal-categories?pagination[page]=1&pagination[pageSize]=10 just works
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreController('api::meal-category.meal-category');
