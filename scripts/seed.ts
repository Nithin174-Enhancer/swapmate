/**
 * Seed script for SwapMate (12 sample items + 4 community profiles).
 *
 * Usage:
 *   npm run seed
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local
 */
import { createClient } from "@supabase/supabase-js";
import { SEED_ITEMS, SEED_PROFILES } from "../src/lib/constants";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment."
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function seed() {
  console.log("Seeding SwapMate profiles...");

  for (const profile of SEED_PROFILES) {
    const { data: existingUser } = await supabase.auth.admin.getUserById(profile.id);
    if (!existingUser?.user) {
      const { error: userErr } = await supabase.auth.admin.createUser({
        id: profile.id,
        email: profile.email,
        password: "SwapMate123!",
        email_confirm: true,
        user_metadata: {
          full_name: profile.full_name,
          avatar_url: profile.avatar_url,
          location: profile.location,
        },
      });
      if (userErr && !userErr.message.includes("already")) {
        console.warn(`Could not create auth user ${profile.email}:`, userErr.message);
      }
    }

    const { error: profileErr } = await supabase.from("profiles").upsert(
      {
        id: profile.id,
        full_name: profile.full_name,
        avatar_url: profile.avatar_url,
        location: profile.location,
      },
      { onConflict: "id" }
    );

    if (profileErr) {
      throw new Error(`Failed seeding profile ${profile.full_name}: ${profileErr.message}`);
    }
  }

  console.log("Seeding 12 sample items...");

  const { error: itemsErr } = await supabase
    .from("items")
    .upsert(SEED_ITEMS, { onConflict: "id" });

  if (itemsErr) {
    throw new Error(`Failed seeding items: ${itemsErr.message}`);
  }

  console.log(`Seeded ${SEED_PROFILES.length} profiles and ${SEED_ITEMS.length} items.`);
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
