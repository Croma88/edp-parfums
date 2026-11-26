import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { addresses } from "@/db/schema";
import { KENYA_COUNTIES } from "@/lib/utils";
import { getCurrentUser } from "@/server/auth";
import { mpesaConfigured } from "@/server/mpesa";
import { getSettings } from "@/server/settings";
import { CheckoutClient } from "./CheckoutClient";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const [user, s] = await Promise.all([getCurrentUser(), getSettings()]);
  let saved: typeof addresses.$inferSelect[] = [];
  if (user) {
    try {
      saved = await db.select().from(addresses).where(eq(addresses.userId, user.id)).orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
    } catch {
      saved = [];
    }
  }
  return (
    <CheckoutClient
      counties={[...KENYA_COUNTIES]}
      user={user ? { name: user.name, email: user.email, phone: user.phone ?? "" } : null}
      addresses={saved.map((a) => ({ id: a.id, label: a.label, fullName: a.fullName, phone: a.phone, county: a.county, town: a.town, area: a.area, addressLine: a.addressLine, instructions: a.instructions ?? "" }))}
      giftWrapFee={s.checkout.giftWrapFee}
      giftWrapLabel={s.checkout.giftWrapLabel}
      mpesaReady={mpesaConfigured()}
    />
  );
}
