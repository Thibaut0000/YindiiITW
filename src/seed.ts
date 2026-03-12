// src/seed.ts
//
// seed script to fill the database with demo data on first launch
// it checks if stores already exist, and if so it skips everything
// i used Claude Code to help me write this since there's a lot of repetitive data
// but the structure and choices are mine (which stores, which meals, why, etc.)

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

// -----------------------------------------------
// helpers
// -----------------------------------------------

// strapi's "blocks" rich text format needs this structure
// i kept it simple — just single paragraphs, no fancy formatting
function textBlock(text: string) {
  return [{ type: 'paragraph', children: [{ type: 'text', text }] }];
}

// order numbers follow the same pattern as createOrderFromCart: YDXX + 7 digits
// i use sequential numbers here since it's simpler than random for seed data
function makeOrderNumber(index: number): string {
  return `YDXX${(1000000 + index).toString()}`;
}

// date helpers — used to create orders with different ages
function daysAgo(d: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - d);
  return date;
}

function minutesAgo(m: number): Date {
  const date = new Date();
  date.setMinutes(date.getMinutes() - m);
  return date;
}

// downloads an image from a url and uploads it into strapi's media library
// i used unsplash for realistic photos — they serve resized images via url params
// if the download fails for whatever reason (network, firewall, etc.), the fallback
// creates a tiny colored placeholder so required media fields don't crash the seed
async function uploadImageFromUrl(strapi: any, url: string, fileName: string) {
  try {
    const response = await fetch(url, { redirect: 'follow' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const buffer = Buffer.from(await response.arrayBuffer());
    return await uploadBuffer(strapi, buffer, fileName, 'image/jpeg');
  } catch (err: any) {
    console.warn(`  [warn] couldn't fetch ${fileName}: ${err.message}, using placeholder`);
    return await uploadPlaceholder(strapi, fileName);
  }
}

// uploads a raw buffer as a file into strapi's media library
async function uploadBuffer(strapi: any, buffer: Buffer, fileName: string, mime: string) {
  // i write to a temp file first because strapi's upload service expects a file path
  const tmpPath = path.join(os.tmpdir(), `seed-${Date.now()}-${fileName}`);
  fs.writeFileSync(tmpPath, buffer);

  // strapi v5 uses formidable v3 format — properties are filepath, originalFilename, mimetype
  // (not path/name/type like in v4 — that one took me a while to figure out)
  const uploaded = await strapi.plugin('upload').service('upload').upload({
    data: {
      fileInfo: {
        name: fileName,
        alternativeText: fileName.replace(/\.[^.]+$/, '').replace(/-/g, ' '),
      },
    },
    files: {
      filepath: tmpPath,
      originalFilename: fileName,
      mimetype: mime,
      size: buffer.length,
    },
  });

  // cleanup the temp file
  try { fs.unlinkSync(tmpPath); } catch (_) {}
  return uploaded[0];
}

// tiny 1x1 orange PNG in base64 — used as fallback when image downloads fail
// it's not pretty but it keeps the seed from crashing on required media fields
async function uploadPlaceholder(strapi: any, fileName: string) {
  const pixel = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8H8BYDwAFegHS8+X7mgAAAABJRU5ErkJggg==',
    'base64'
  );
  return await uploadBuffer(strapi, pixel, fileName, 'image/png');
}

// -----------------------------------------------
// main seed function
// -----------------------------------------------

export async function seedIfEmpty(strapi: any) {
  // check if the db already has data — no point re-seeding on every restart
  const storeCount = await strapi.db.query('api::store.store').count();
  if (storeCount > 0) {
    console.log('[seed] database already has data, skipping seed');
    return;
  }

  console.log('[seed] populating database with demo data...');
  console.log('  (this might take a minute because of image downloads)');

  // --- 1) images from unsplash for realistic looking data ---
  console.log('  downloading store logos...');

  const [pilotLogo, yindiiLogo, cesiLogo] = await Promise.all([
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=400&h=400&fit=crop', 'pilot-logo.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=400&h=400&fit=crop', 'yindii-logo.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1562774053-701939374585?w=400&h=400&fit=crop', 'cesi-logo.jpg'),
  ]);

  console.log('  downloading meal images...');

  // i download all meal images in parallel to speed things up
  const [
    imgPadThai, imgGreenCurry, imgTomYum, imgMangoRice, imgThaiTea,
    imgSomTam, imgSatay, imgRoti, imgCoconut, imgMassaman,
    imgCoconutIce, imgCroque, imgCroissant, imgLatte, imgSalad,
  ] = await Promise.all([
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1559314809-0d155014e29e?w=300', 'pad-thai.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1455619452474-d2be8b1e70cd?w=300', 'green-curry.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1548943487-a2e4e43b4853?w=300', 'tom-yum.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?w=300', 'mango-sticky-rice.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=300', 'thai-iced-tea.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1569058242567-93de6f36f8e6?w=300', 'som-tam.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1529692236671-f1f6cf9683ba?w=300', 'chicken-satay.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=300', 'banana-roti.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1525385133512-2f3bdd039054?w=300', 'coconut-water.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=300', 'massaman-curry.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1570197571499-166b36435e9f?w=300', 'coconut-ice-cream.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=300', 'croque-monsieur.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1555507036-ab1f4038024a?w=300', 'croissant.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=300', 'cafe-latte.jpg'),
    uploadImageFromUrl(strapi, 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=300', 'salade-cesar.jpg'),
  ]);

  // --- 2) store categories ---
  console.log('  creating store categories...');

  const catRestaurant = await strapi.entityService.create('api::store-category.store-category', {
    data: { name: 'Restaurants', description: textBlock('Traditional sit-down restaurants and diners'), publishedAt: new Date() },
  });
  const catStreetFood = await strapi.entityService.create('api::store-category.store-category', {
    data: { name: 'Street Food', description: textBlock('Bangkok street food vendors and stalls'), publishedAt: new Date() },
  });
  const catCampus = await strapi.entityService.create('api::store-category.store-category', {
    data: { name: 'Campus', description: textBlock('University canteens and school cafeterias'), publishedAt: new Date() },
  });

  // --- 3) stores ---
  // Pilot and Yindii are enabled, Cesi is disabled on purpose for task 2 testing
  console.log('  creating stores...');

  const pilot = await strapi.entityService.create('api::store.store', {
    data: {
      name: 'Pilot',
      description: textBlock('Pilot is a cozy Thai restaurant near Sukhumvit, known for homemade recipes and daily fresh cooking. They partner with Yindii to rescue their surplus meals every evening instead of throwing them away.'),
      address: '45 Sukhumvit Soi 49, Bangkok 10110',
      latlong: '13.7327,100.5785',
      pickup_note: 'Come to the back door near the parking, ring the bell twice',
      enabled: true,
      logo: pilotLogo.id,
      store_categories: [catRestaurant.id],
      publishedAt: new Date(),
    },
  });

  const yindii = await strapi.entityService.create('api::store.store', {
    data: {
      name: 'Yindii',
      description: textBlock("Yindii's own test kitchen in Silom. We cook fresh every day and whatever is left goes on the app. Best street food vibes and zero waste — because we practice what we preach!"),
      address: '78 Silom Road, Bangkok 10500',
      latlong: '13.7262,100.5237',
      pickup_note: 'Pickup at the front counter, just show your order number',
      enabled: true,
      logo: yindiiLogo.id,
      store_categories: [catStreetFood.id],
      publishedAt: new Date(),
    },
  });

  const cesi = await strapi.entityService.create('api::store.store', {
    data: {
      name: 'Cesi',
      description: textBlock('CESI campus canteen in Bordeaux. Currently disabled while we finalize the partnership. French classics meet the anti-waste philosophy — coming soon!'),
      address: '93 Avenue de la Libération, Bordeaux 33000',
      latlong: '44.8378,-0.5792',
      pickup_note: 'Building C, ground floor, ask at the reception',
      enabled: false, // disabled — meals from this store should NOT generate stock events (task 2)
      logo: cesiLogo.id,
      store_categories: [catCampus.id],
      publishedAt: new Date(),
    },
  });

  // --- 4) meal categories (task 5 relation) ---
  console.log('  creating meal categories...');

  const mcThai = await strapi.entityService.create('api::meal-category.meal-category', {
    data: { name: 'Thai Classics', description: textBlock('Traditional Thai dishes — curries, stir-fries and soups'), publishedAt: new Date() },
  });
  const mcDesserts = await strapi.entityService.create('api::meal-category.meal-category', {
    data: { name: 'Desserts', description: textBlock('Sweet treats, pastries and ice cream'), publishedAt: new Date() },
  });
  const mcDrinks = await strapi.entityService.create('api::meal-category.meal-category', {
    data: { name: 'Drinks', description: textBlock('Refreshing beverages, teas and coffees'), publishedAt: new Date() },
  });
  const mcHealthy = await strapi.entityService.create('api::meal-category.meal-category', {
    data: { name: 'Healthy', description: textBlock('Light, nutritious and fresh options'), publishedAt: new Date() },
  });

  // --- 5) meals ---
  // 15 total, mix of available/unavailable and different recurring_stock values
  // meals from disabled stores or with available_to_purchase=false won't get stock events (task 2)
  console.log('  creating meals...');

  // --- Pilot meals (5) ---
  const padThai = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Pad Thai Special',
      description: textBlock('Our signature pad thai with tiger shrimp, crushed peanuts and fresh lime. Made from scratch every morning by Chef Somchai.'),
      price: 4.50, discount_percentage: 30,
      store: pilot.id, available_to_purchase: true, recurring_stock: 5,
      images: imgPadThai ? [imgPadThai.id] : [],
      meal_categories: [mcThai.id],
      publishedAt: new Date(),
    },
  });

  const greenCurry = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Green Curry Chicken',
      description: textBlock('Creamy green curry with tender chicken breast, Thai basil, bamboo shoots and kaffir lime. Served with jasmine rice.'),
      price: 5.20, discount_percentage: 25,
      store: pilot.id, available_to_purchase: true, recurring_stock: 3,
      images: imgGreenCurry ? [imgGreenCurry.id] : [],
      meal_categories: [mcThai.id, mcHealthy.id],
      publishedAt: new Date(),
    },
  });

  const tomYum = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Tom Yum Kung',
      description: textBlock('Hot and sour prawn soup with lemongrass, galangal and fresh chili. The real deal — not the instant packet version!'),
      price: 5.80, discount_percentage: 35,
      store: pilot.id, available_to_purchase: true, recurring_stock: 4,
      images: imgTomYum ? [imgTomYum.id] : [],
      meal_categories: [mcThai.id],
      publishedAt: new Date(),
    },
  });

  const mangoRice = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Mango Sticky Rice',
      description: textBlock('Sweet sticky rice with fresh Thai mango and coconut cream drizzle. The ultimate Thai dessert — seasonal, so grab it while you can.'),
      price: 3.00, discount_percentage: 40,
      store: pilot.id, available_to_purchase: true, recurring_stock: 6,
      images: imgMangoRice ? [imgMangoRice.id] : [],
      meal_categories: [mcDesserts.id],
      publishedAt: new Date(),
    },
  });

  // this meal is NOT available on purpose — it should not generate stock events
  const thaiTea = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Thai Iced Tea',
      description: textBlock('Classic orange Thai tea with condensed milk. Currently off the menu while we switch to a new tea supplier.'),
      price: 2.00, discount_percentage: 20,
      store: pilot.id, available_to_purchase: false, recurring_stock: 0,
      images: imgThaiTea ? [imgThaiTea.id] : [],
      meal_categories: [mcDrinks.id],
      publishedAt: new Date(),
    },
  });

  // --- Yindii meals (6) ---
  const somTam = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Som Tam Papaya Salad',
      description: textBlock('Green papaya salad with cherry tomatoes, long beans, peanuts and dried shrimp. We make it spicy by default — ask for mild if needed.'),
      price: 3.50, discount_percentage: 30,
      store: yindii.id, available_to_purchase: true, recurring_stock: 8,
      images: imgSomTam ? [imgSomTam.id] : [],
      meal_categories: [mcThai.id, mcHealthy.id],
      publishedAt: new Date(),
    },
  });

  const satay = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Chicken Satay',
      description: textBlock('Grilled chicken skewers marinated in turmeric and coconut milk. Served with homemade peanut sauce and cucumber relish.'),
      price: 4.00, discount_percentage: 25,
      store: yindii.id, available_to_purchase: true, recurring_stock: 5,
      images: imgSatay ? [imgSatay.id] : [],
      meal_categories: [mcThai.id],
      publishedAt: new Date(),
    },
  });

  const bananaRoti = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Banana Roti',
      description: textBlock('Crispy roti flatbread stuffed with caramelized banana, drizzled with condensed milk and Nutella. Street food heaven.'),
      price: 2.50, discount_percentage: 45,
      store: yindii.id, available_to_purchase: true, recurring_stock: 10,
      images: imgRoti ? [imgRoti.id] : [],
      meal_categories: [mcDesserts.id],
      publishedAt: new Date(),
    },
  });

  const coconutWater = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Fresh Coconut Water',
      description: textBlock('Straight from the coconut, no added sugar, no processing. We get them fresh from the Ratchaburi market every morning.'),
      price: 2.20, discount_percentage: 15,
      store: yindii.id, available_to_purchase: true, recurring_stock: 12,
      images: imgCoconut ? [imgCoconut.id] : [],
      meal_categories: [mcDrinks.id, mcHealthy.id],
      publishedAt: new Date(),
    },
  });

  const massaman = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Massaman Curry',
      description: textBlock('Rich and mildly spicy curry with potatoes, roasted peanuts and slow-cooked beef. Southern Thai comfort food at its finest.'),
      price: 5.50, discount_percentage: 30,
      store: yindii.id, available_to_purchase: true, recurring_stock: 4,
      images: imgMassaman ? [imgMassaman.id] : [],
      meal_categories: [mcThai.id],
      publishedAt: new Date(),
    },
  });

  // not available — should be skipped by stock event creation
  const coconutIce = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Coconut Ice Cream',
      description: textBlock('Homemade coconut ice cream served in a real coconut shell with peanuts and sweet corn. Temporarily off the menu — our coconut guy is on vacation.'),
      price: 2.80, discount_percentage: 50,
      store: yindii.id, available_to_purchase: false, recurring_stock: 0,
      images: imgCoconutIce ? [imgCoconutIce.id] : [],
      meal_categories: [mcDesserts.id],
      publishedAt: new Date(),
    },
  });

  // --- Cesi meals (4) — store is disabled, so none of these should get stock events ---
  const croque = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Croque Monsieur',
      description: textBlock('Classic French grilled ham and cheese with béchamel sauce. Simple, cheesy, perfect for a quick campus lunch.'),
      price: 3.50, discount_percentage: 20,
      store: cesi.id, available_to_purchase: true, recurring_stock: 8,
      images: imgCroque ? [imgCroque.id] : [],
      publishedAt: new Date(),
    },
  });

  const croissant = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Croissant au Beurre',
      description: textBlock('Freshly baked butter croissant. Golden, flaky, buttery — baked on campus every morning at 6am.'),
      price: 1.80, discount_percentage: 30,
      store: cesi.id, available_to_purchase: true, recurring_stock: 15,
      images: imgCroissant ? [imgCroissant.id] : [],
      meal_categories: [mcDesserts.id],
      publishedAt: new Date(),
    },
  });

  const cafeLatte = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Café Latte',
      description: textBlock('Double shot espresso with steamed oat milk. Made with locally roasted beans from a small Bordeaux roastery.'),
      price: 2.50, discount_percentage: 10,
      store: cesi.id, available_to_purchase: true, recurring_stock: 20,
      images: imgLatte ? [imgLatte.id] : [],
      meal_categories: [mcDrinks.id],
      publishedAt: new Date(),
    },
  });

  const saladCesar = await strapi.entityService.create('api::meal.meal', {
    data: {
      name: 'Salade César',
      description: textBlock('Crisp romaine, crunchy croutons, shaved parmesan and grilled chicken with house-made Caesar dressing.'),
      price: 4.00, discount_percentage: 25,
      store: cesi.id, available_to_purchase: true, recurring_stock: 5,
      images: imgSalad ? [imgSalad.id] : [],
      meal_categories: [mcHealthy.id],
      publishedAt: new Date(),
    },
  });

  // categories are now linked directly in each meal's create call above
  // no need for a separate linking step

  // --- 7) users ---
  // regular users, not admin. same password for simplicity: Test1234!
  console.log('  creating users (Thibaut, Jay, Shahabas)...');

  const authenticatedRole = await strapi.db.query('plugin::users-permissions.role').findOne({
    where: { type: 'authenticated' },
  });

  const userService = strapi.plugin('users-permissions').service('user');

  const thibaut = await userService.add({
    username: 'thibaut',
    email: 'thibaut@yindii.com',
    password: 'Test1234!',
    provider: 'local',
    confirmed: true,
    blocked: false,
    role: authenticatedRole.id,
  });

  const jay = await userService.add({
    username: 'jay',
    email: 'jay@yindii.com',
    password: 'Test1234!',
    provider: 'local',
    confirmed: true,
    blocked: false,
    role: authenticatedRole.id,
  });

  const shahabas = await userService.add({
    username: 'shahabas',
    email: 'shahabas@yindii.com',
    password: 'Test1234!',
    provider: 'local',
    confirmed: true,
    blocked: false,
    role: authenticatedRole.id,
  });

  // link each user to their store (store_manager relation)
  // thibaut manages Pilot, jay manages Yindii, shahabas manages Cesi
  console.log('  linking users to stores...');
  await strapi.entityService.update('plugin::users-permissions.user', thibaut.id, {
    data: { store: pilot.id },
  });
  await strapi.entityService.update('plugin::users-permissions.user', jay.id, {
    data: { store: yindii.id },
  });
  await strapi.entityService.update('plugin::users-permissions.user', shahabas.id, {
    data: { store: cesi.id },
  });

  // --- 8) orders ---
  // 22 total, enough for pagination to show nicely
  // mixed statuses so recent/history have different content
  console.log('  creating orders...');

  // helper to create an order without repeating myself 22 times
  const createOrder = async (
    index: number,
    userId: number,
    store: any,
    status: string,
    items: any[],
    dateCreated: Date,
    cancelReason?: string,
  ) => {
    const orderValue = items.reduce((sum: number, item: any) => sum + item.price * item.quantity, 0);

    const order = await strapi.entityService.create('api::order.order', {
      data: {
        order_number: makeOrderNumber(index),
        user: userId,
        store: store.id,
        effective_order_date: dateCreated,
        order_items: items,
        order_cancelled_items: cancelReason ? items : [],
        order_status: status,
        cancellation_reason: cancelReason || null,
        order_value: Math.round(orderValue * 100) / 100,
        publishedAt: new Date(),
      },
    });

    // entityService always sets createdAt to "now", but i need orders to appear at different
    // dates in the past (for pagination testing, recent vs history, etc.)
    // so i override createdAt to the intended date with a direct db query
    await strapi.db.query('api::order.order').update({
      where: { id: order.id },
      data: { createdAt: dateCreated },
    });

    return order;
  };

  // order item snapshots — same format as what createOrderFromCart produces
  // (a snapshot of the meal data + quantity at the time of ordering)
  const pilotItems1 = [
    { id: padThai.id, name: 'Pad Thai Special', price: 4.50, discount_percentage: 30, quantity: 2 },
    { id: mangoRice.id, name: 'Mango Sticky Rice', price: 3.00, discount_percentage: 40, quantity: 1 },
  ];
  const pilotItems2 = [
    { id: greenCurry.id, name: 'Green Curry Chicken', price: 5.20, discount_percentage: 25, quantity: 1 },
    { id: tomYum.id, name: 'Tom Yum Kung', price: 5.80, discount_percentage: 35, quantity: 1 },
  ];
  const pilotItems3 = [
    { id: tomYum.id, name: 'Tom Yum Kung', price: 5.80, discount_percentage: 35, quantity: 2 },
  ];
  const yindiiItems1 = [
    { id: somTam.id, name: 'Som Tam Papaya Salad', price: 3.50, discount_percentage: 30, quantity: 1 },
    { id: satay.id, name: 'Chicken Satay', price: 4.00, discount_percentage: 25, quantity: 2 },
  ];
  const yindiiItems2 = [
    { id: massaman.id, name: 'Massaman Curry', price: 5.50, discount_percentage: 30, quantity: 1 },
    { id: bananaRoti.id, name: 'Banana Roti', price: 2.50, discount_percentage: 45, quantity: 3 },
  ];
  const yindiiItems3 = [
    { id: coconutWater.id, name: 'Fresh Coconut Water', price: 2.20, discount_percentage: 15, quantity: 2 },
  ];

  let idx = 0;

  // --- Thibaut's orders (9) ---
  await createOrder(idx++, thibaut.id, pilot, 'completed', pilotItems1, daysAgo(10));
  await createOrder(idx++, thibaut.id, pilot, 'completed', pilotItems2, daysAgo(8));
  await createOrder(idx++, thibaut.id, yindii, 'completed', yindiiItems1, daysAgo(7));
  await createOrder(idx++, thibaut.id, yindii, 'paid', yindiiItems2, daysAgo(5));
  await createOrder(idx++, thibaut.id, pilot, 'completed', pilotItems3, daysAgo(4));
  await createOrder(idx++, thibaut.id, pilot, 'canceled', pilotItems1, daysAgo(3), 'customer canceled');
  await createOrder(idx++, thibaut.id, yindii, 'ready_for_pickup', yindiiItems3, daysAgo(2));
  await createOrder(idx++, thibaut.id, yindii, 'timeout', yindiiItems1, daysAgo(6));
  // created 20 min ago, still "created" → the timeout cron should transition this to "timeout"
  await createOrder(idx++, thibaut.id, pilot, 'created', pilotItems2, minutesAgo(20));

  // --- Jay's orders (7) ---
  await createOrder(idx++, jay.id, yindii, 'completed', yindiiItems2, daysAgo(9));
  await createOrder(idx++, jay.id, pilot, 'completed', pilotItems1, daysAgo(6));
  await createOrder(idx++, jay.id, yindii, 'paid', yindiiItems3, daysAgo(3));
  await createOrder(idx++, jay.id, pilot, 'completed', pilotItems3, daysAgo(5));
  await createOrder(idx++, jay.id, yindii, 'canceled', yindiiItems1, daysAgo(4), 'store has no surplus');
  await createOrder(idx++, jay.id, pilot, 'ready_for_pickup', pilotItems2, daysAgo(1));
  await createOrder(idx++, jay.id, yindii, 'timeout', yindiiItems2, daysAgo(7));

  // --- Shahabas's orders (6) ---
  await createOrder(idx++, shahabas.id, pilot, 'completed', pilotItems2, daysAgo(8));
  await createOrder(idx++, shahabas.id, yindii, 'completed', yindiiItems1, daysAgo(6));
  await createOrder(idx++, shahabas.id, pilot, 'paid', pilotItems1, daysAgo(2));
  await createOrder(idx++, shahabas.id, yindii, 'completed', yindiiItems2, daysAgo(4));
  await createOrder(idx++, shahabas.id, yindii, 'completed', yindiiItems3, daysAgo(10));
  // created 25 min ago, still "created" → the cron should catch this one too
  await createOrder(idx++, shahabas.id, pilot, 'created', pilotItems3, minutesAgo(25));

  // --- 9) stock events ---
  // initial stock so meals are purchasable right away, the midnight cron will add more daily
  // only for meals that are available and belong to an enabled store
  console.log('  creating initial stock events...');

  const mealsWithStock = [
    { meal: padThai, qty: 5 },
    { meal: greenCurry, qty: 3 },
    { meal: tomYum, qty: 4 },
    { meal: mangoRice, qty: 6 },
    { meal: somTam, qty: 8 },
    { meal: satay, qty: 5 },
    { meal: bananaRoti, qty: 10 },
    { meal: coconutWater, qty: 12 },
    { meal: massaman, qty: 4 },
  ];

  for (const { meal, qty } of mealsWithStock) {
    await strapi.entityService.create('api::stock-event.stock-event', {
      data: {
        meal: meal.id,
        quantity: qty,
        type: 'INCREMENT',
        event_source: 'store',
        event_time: new Date(),
        publishedAt: new Date(),
      },
    });
  }

  // --- done ---
  console.log('');
  console.log('[seed] done! summary:');
  console.log('  - 3 store categories (Restaurants, Street Food, Campus)');
  console.log('  - 3 stores: Pilot (enabled), Yindii (enabled), Cesi (disabled)');
  console.log('  - 4 meal categories (Thai Classics, Desserts, Drinks, Healthy)');
  console.log('  - 15 meals with categories linked (5 Pilot + 6 Yindii + 4 Cesi)');
  console.log('  - 3 users: thibaut->Pilot, jay->Yindii, shahabas->Cesi (password: Test1234!)');
  console.log(`  - ${idx} orders with mixed statuses`);
  console.log('  - 9 stock events for available meals in enabled stores');
  console.log('');
}
