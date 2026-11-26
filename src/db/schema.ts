import { relations, sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgSequence,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ───────────────────────── Enums ───────────────────────── */

export const roleEnum = pgEnum("role", ["customer", "staff", "admin"]);
export const genderEnum = pgEnum("gender", ["men", "women", "unisex"]);
export const concentrationEnum = pgEnum("concentration", [
  "Extrait de Parfum",
  "Parfum",
  "Eau de Parfum",
  "Eau de Toilette",
  "Eau de Cologne",
  "Perfume Oil",
  "Body Mist",
  "Gift Set",
]);
export const stockReasonEnum = pgEnum("stock_reason", [
  "initial",
  "restock",
  "sale",
  "adjustment",
  "return",
  "cancellation",
]);
export const promoTypeEnum = pgEnum("promo_type", ["percentage", "fixed", "bogo"]);
export const promoScopeEnum = pgEnum("promo_scope", ["store", "category", "product"]);
export const cartStatusEnum = pgEnum("cart_status", ["active", "converted", "abandoned"]);
export const orderStatusEnum = pgEnum("order_status", [
  "pending_payment",
  "paid",
  "processing",
  "dispatched",
  "delivered",
  "payment_failed",
  "cancelled",
  "refunded",
]);
export const paymentStatusEnum = pgEnum("payment_status", [
  "unpaid",
  "pending",
  "paid",
  "failed",
  "refunded",
  "partially_refunded",
]);
export const txnStatusEnum = pgEnum("txn_status", [
  "initiated",
  "pending",
  "success",
  "failed",
  "cancelled",
  "timeout",
]);
export const reviewStatusEnum = pgEnum("review_status", ["pending", "approved", "rejected"]);

export const orderNumberSeq = pgSequence("order_number_seq", { startWith: 10001, increment: 1 });

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const created = () => ts("created_at").notNull().defaultNow();
const updated = () => ts("updated_at").notNull().defaultNow();

/* ───────────────────────── Identity ───────────────────────── */

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    phone: text("phone"),
    role: roleEnum("role").notNull().default("customer"),
    marketingConsent: boolean("marketing_consent").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    lastLoginAt: ts("last_login_at"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [uniqueIndex("users_email_uq").on(sql`lower(${t.email})`)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(), // sha256 of the opaque token stored in the cookie
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    userAgent: text("user_agent"),
    ip: text("ip"),
    createdAt: created(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const passwordResets = pgTable("password_resets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: ts("expires_at").notNull(),
  usedAt: ts("used_at"),
  createdAt: created(),
});

export const addresses = pgTable("addresses", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  label: text("label").notNull().default("Home"),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  county: text("county").notNull(),
  town: text("town").notNull(),
  area: text("area").notNull(),
  addressLine: text("address_line").notNull(),
  instructions: text("instructions"),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: created(),
});

/* ───────────────────────── Catalogue ───────────────────────── */

export const brands = pgTable("brands", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  createdAt: created(),
});

export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  image: text("image"),
  href: text("href"), // optional custom destination; defaults to /collections/[slug]
  sortOrder: integer("sort_order").notNull().default(0),
  showOnHome: boolean("show_on_home").notNull().default(true),
  isCollection: boolean("is_collection").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: created(),
});

export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "set null" }),
    tagline: text("tagline"),
    description: text("description").notNull().default(""),
    gender: genderEnum("gender").notNull().default("unisex"),
    concentration: concentrationEnum("concentration").notNull().default("Eau de Parfum"),
    family: text("family").notNull().default("Woody"),
    topNotes: text("top_notes").array().notNull().default(sql`'{}'::text[]`),
    heartNotes: text("heart_notes").array().notNull().default(sql`'{}'::text[]`),
    baseNotes: text("base_notes").array().notNull().default(sql`'{}'::text[]`),
    longevity: integer("longevity").notNull().default(3), // 1-5
    sillage: integer("sillage").notNull().default(3), // 1-5
    occasions: text("occasions").array().notNull().default(sql`'{}'::text[]`),
    seasons: text("seasons").array().notNull().default(sql`'{}'::text[]`),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    isFeatured: boolean("is_featured").notNull().default(false),
    isBestseller: boolean("is_bestseller").notNull().default(false),
    isNewArrival: boolean("is_new_arrival").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    metaTitle: text("meta_title"),
    metaDescription: text("meta_description"),
    ratingAvg: numeric("rating_avg", { precision: 3, scale: 2 }).notNull().default("0"),
    ratingCount: integer("rating_count").notNull().default(0),
    soldCount: integer("sold_count").notNull().default(0),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("products_active_idx").on(t.isActive), index("products_brand_idx").on(t.brandId)],
);

export const productCategories = pgTable(
  "product_categories",
  {
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").notNull().references(() => categories.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.productId, t.categoryId] })],
);

export const productImages = pgTable("product_images", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  alt: text("alt"),
  sortOrder: integer("sort_order").notNull().default(0),
  width: integer("width"),
  height: integer("height"),
  createdAt: created(),
});

export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    label: text("label").notNull(), // e.g. "100 ml"
    sizeMl: integer("size_ml"),
    sku: text("sku").notNull().unique(),
    price: integer("price").notNull(), // regular selling price, whole KES
    compareAtPrice: integer("compare_at_price"), // "original price" shown struck through
    salePrice: integer("sale_price"), // scheduled sale price
    saleStartsAt: ts("sale_starts_at"),
    saleEndsAt: ts("sale_ends_at"),
    stock: integer("stock").notNull().default(0),
    lowStockThreshold: integer("low_stock_threshold").notNull().default(5),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("variants_product_idx").on(t.productId)],
);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    variantId: uuid("variant_id").notNull().references(() => productVariants.id, { onDelete: "cascade" }),
    change: integer("change").notNull(),
    balanceAfter: integer("balance_after").notNull(),
    reason: stockReasonEnum("reason").notNull(),
    reference: text("reference"),
    note: text("note"),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: created(),
  },
  (t) => [index("stock_mov_variant_idx").on(t.variantId)],
);

/* ───────────────────────── Promotions ───────────────────────── */

export const promotions = pgTable("promotions", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description"),
  code: text("code").unique(), // null = automatic promotion (no code needed)
  type: promoTypeEnum("type").notNull(),
  value: integer("value").notNull().default(0), // % for percentage, KES for fixed
  scope: promoScopeEnum("scope").notNull().default("store"),
  productIds: uuid("product_ids").array().notNull().default(sql`'{}'::uuid[]`),
  categoryIds: uuid("category_ids").array().notNull().default(sql`'{}'::uuid[]`),
  minSubtotal: integer("min_subtotal").notNull().default(0),
  maxDiscount: integer("max_discount"),
  usageLimit: integer("usage_limit"),
  usageCount: integer("usage_count").notNull().default(0),
  perCustomerLimit: integer("per_customer_limit"),
  firstOrderOnly: boolean("first_order_only").notNull().default(false),
  startsAt: ts("starts_at"),
  endsAt: ts("ends_at"),
  isActive: boolean("is_active").notNull().default(true),
  showBadge: boolean("show_badge").notNull().default(true),
  badgeLabel: text("badge_label"),
  createdAt: created(),
  updatedAt: updated(),
});

export const promotionRedemptions = pgTable("promotion_redemptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  promotionId: uuid("promotion_id").notNull().references(() => promotions.id, { onDelete: "cascade" }),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  email: text("email"),
  phone: text("phone"),
  amount: integer("amount").notNull(),
  createdAt: created(),
});

/* ───────────────────────── Cart & wishlist ───────────────────────── */

export const carts = pgTable(
  "carts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    email: text("email"),
    phone: text("phone"),
    name: text("name"),
    reminderConsent: boolean("reminder_consent").notNull().default(false),
    couponCode: text("coupon_code"),
    status: cartStatusEnum("status").notNull().default("active"),
    reminderSentAt: ts("reminder_sent_at"),
    recoveredAt: ts("recovered_at"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("carts_user_idx").on(t.userId)],
);

export const cartItems = pgTable(
  "cart_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cartId: uuid("cart_id").notNull().references(() => carts.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id").notNull().references(() => productVariants.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull().default(1),
    createdAt: created(),
  },
  (t) => [uniqueIndex("cart_items_uq").on(t.cartId, t.variantId)],
);

export const wishlistItems = pgTable(
  "wishlist_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    visitorId: text("visitor_id"),
    productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    createdAt: created(),
  },
  (t) => [index("wishlist_user_idx").on(t.userId), index("wishlist_visitor_idx").on(t.visitorId)],
);

/* ───────────────────────── Delivery ───────────────────────── */

export const deliveryZones = pgTable("delivery_zones", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  counties: text("counties").array().notNull().default(sql`'{}'::text[]`), // empty = all other counties
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: created(),
});

export const deliveryRates = pgTable("delivery_rates", {
  id: uuid("id").primaryKey().defaultRandom(),
  zoneId: uuid("zone_id").notNull().references(() => deliveryZones.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  fee: integer("fee").notNull().default(0),
  freeOver: integer("free_over"),
  etaLabel: text("eta_label").notNull().default("2-4 business days"),
  isActive: boolean("is_active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

/* ───────────────────────── Orders & payments ───────────────────────── */

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderNumber: text("order_number").notNull().unique(),
    accessToken: text("access_token").notNull(), // lets guests view their own confirmation
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    cartId: uuid("cart_id"),
    status: orderStatusEnum("status").notNull().default("pending_payment"),
    paymentStatus: paymentStatusEnum("payment_status").notNull().default("unpaid"),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    fullName: text("full_name").notNull(),
    county: text("county").notNull(),
    town: text("town").notNull(),
    area: text("area").notNull(),
    addressLine: text("address_line").notNull(),
    instructions: text("instructions"),
    deliveryRateId: uuid("delivery_rate_id"),
    deliveryMethod: text("delivery_method").notNull(),
    deliveryEta: text("delivery_eta"),
    deliveryFee: integer("delivery_fee").notNull().default(0),
    isGift: boolean("is_gift").notNull().default(false),
    giftWrap: boolean("gift_wrap").notNull().default(false),
    giftWrapFee: integer("gift_wrap_fee").notNull().default(0),
    giftMessage: text("gift_message"),
    recipientName: text("recipient_name"),
    recipientPhone: text("recipient_phone"),
    subtotal: integer("subtotal").notNull(),
    discountTotal: integer("discount_total").notNull().default(0),
    total: integer("total").notNull(),
    couponCode: text("coupon_code"),
    discounts: jsonb("discounts").$type<{ promotionId: string; name: string; amount: number; code?: string | null }[]>().notNull().default([]),
    courierName: text("courier_name"),
    riderPhone: text("rider_phone"),
    trackingRef: text("tracking_ref"),
    marketingConsent: boolean("marketing_consent").notNull().default(false),
    stockCommitted: boolean("stock_committed").notNull().default(false),
    stockIssue: boolean("stock_issue").notNull().default(false),
    paidAt: ts("paid_at"),
    dispatchedAt: ts("dispatched_at"),
    deliveredAt: ts("delivered_at"),
    cancelledAt: ts("cancelled_at"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [
    index("orders_user_idx").on(t.userId),
    index("orders_status_idx").on(t.status),
    index("orders_created_idx").on(t.createdAt),
  ],
);

export const orderItems = pgTable("order_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
  variantId: uuid("variant_id").references(() => productVariants.id, { onDelete: "set null" }),
  productName: text("product_name").notNull(),
  variantLabel: text("variant_label").notNull(),
  sku: text("sku").notNull(),
  image: text("image"),
  unitPrice: integer("unit_price").notNull(),
  quantity: integer("quantity").notNull(),
  lineTotal: integer("line_total").notNull(),
});

export const orderEvents = pgTable(
  "order_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    status: orderStatusEnum("status"),
    note: text("note"),
    isInternal: boolean("is_internal").notNull().default(false),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: created(),
  },
  (t) => [index("order_events_order_idx").on(t.orderId)],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    method: text("method").notNull().default("mpesa"),
    phone: text("phone").notNull(),
    amount: integer("amount").notNull(),
    status: txnStatusEnum("status").notNull().default("initiated"),
    merchantRequestId: text("merchant_request_id"),
    checkoutRequestId: text("checkout_request_id").unique(),
    mpesaReceipt: text("mpesa_receipt").unique(),
    resultCode: integer("result_code"),
    resultDesc: text("result_desc"),
    transactionDate: text("transaction_date"),
    paidAmount: integer("paid_amount"),
    paidPhone: text("paid_phone"),
    rawResponse: jsonb("raw_response"),
    rawCallback: jsonb("raw_callback"),
    createdAt: created(),
    updatedAt: updated(),
  },
  (t) => [index("payments_order_idx").on(t.orderId)],
);

export const refunds = pgTable("refunds", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  amount: integer("amount").notNull(),
  reason: text("reason").notNull(),
  method: text("method").notNull().default("M-Pesa reversal"),
  reference: text("reference"),
  restock: boolean("restock").notNull().default(false),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: created(),
});

/* ───────────────────────── Engagement ───────────────────────── */

export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id").references(() => products.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull(),
    authorLocation: text("author_location"),
    avatar: text("avatar"),
    rating: integer("rating").notNull(),
    title: text("title"),
    body: text("body").notNull(),
    status: reviewStatusEnum("status").notNull().default("pending"),
    isVerified: boolean("is_verified").notNull().default(false),
    isFeatured: boolean("is_featured").notNull().default(false),
    createdAt: created(),
  },
  (t) => [index("reviews_product_idx").on(t.productId)],
);

export const subscribers = pgTable(
  "subscribers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    source: text("source").notNull().default("website"),
    unsubscribedAt: ts("unsubscribed_at"),
    createdAt: created(),
  },
  (t) => [uniqueIndex("subscribers_email_uq").on(sql`lower(${t.email})`)],
);

export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  message: text("message").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: created(),
});

/* ───────────────────────── Platform ───────────────────────── */

export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updated(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    userEmail: text("user_email"),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    details: jsonb("details"),
    ip: text("ip"),
    createdAt: created(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  resetAt: ts("reset_at").notNull(),
});

export const notificationLog = pgTable("notification_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  channel: text("channel").notNull(), // email | sms
  recipient: text("recipient").notNull(),
  subject: text("subject"),
  template: text("template"),
  status: text("status").notNull(), // sent | failed | logged
  error: text("error"),
  createdAt: created(),
});

/* ───────────────────────── Relations ───────────────────────── */

export const productsRelations = relations(products, ({ one, many }) => ({
  brand: one(brands, { fields: [products.brandId], references: [brands.id] }),
  images: many(productImages),
  variants: many(productVariants),
  categories: many(productCategories),
  reviews: many(reviews),
}));
export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}));
export const productVariantsRelations = relations(productVariants, ({ one, many }) => ({
  product: one(products, { fields: [productVariants.productId], references: [products.id] }),
  movements: many(stockMovements),
}));
export const productCategoriesRelations = relations(productCategories, ({ one }) => ({
  product: one(products, { fields: [productCategories.productId], references: [products.id] }),
  category: one(categories, { fields: [productCategories.categoryId], references: [categories.id] }),
}));
export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(productCategories),
}));
export const brandsRelations = relations(brands, ({ many }) => ({ products: many(products) }));
export const stockMovementsRelations = relations(stockMovements, ({ one }) => ({
  variant: one(productVariants, { fields: [stockMovements.variantId], references: [productVariants.id] }),
  user: one(users, { fields: [stockMovements.userId], references: [users.id] }),
}));
export const cartsRelations = relations(carts, ({ many }) => ({ items: many(cartItems) }));
export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  cart: one(carts, { fields: [cartItems.cartId], references: [carts.id] }),
  variant: one(productVariants, { fields: [cartItems.variantId], references: [productVariants.id] }),
}));
export const ordersRelations = relations(orders, ({ many, one }) => ({
  items: many(orderItems),
  events: many(orderEvents),
  payments: many(payments),
  refunds: many(refunds),
  user: one(users, { fields: [orders.userId], references: [users.id] }),
}));
export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));
export const orderEventsRelations = relations(orderEvents, ({ one }) => ({
  order: one(orders, { fields: [orderEvents.orderId], references: [orders.id] }),
  user: one(users, { fields: [orderEvents.userId], references: [users.id] }),
}));
export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, { fields: [payments.orderId], references: [orders.id] }),
}));
export const refundsRelations = relations(refunds, ({ one }) => ({
  order: one(orders, { fields: [refunds.orderId], references: [orders.id] }),
}));
export const deliveryZonesRelations = relations(deliveryZones, ({ many }) => ({ rates: many(deliveryRates) }));
export const deliveryRatesRelations = relations(deliveryRates, ({ one }) => ({
  zone: one(deliveryZones, { fields: [deliveryRates.zoneId], references: [deliveryZones.id] }),
}));
export const reviewsRelations = relations(reviews, ({ one }) => ({
  product: one(products, { fields: [reviews.productId], references: [products.id] }),
}));
export const usersRelations = relations(users, ({ many }) => ({
  orders: many(orders),
  addresses: many(addresses),
}));
