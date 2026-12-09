import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";
import { SEED_ITEMS, SEED_PROFILES } from "@/lib/constants";
import {
  localCreateItem,
  localCreateSwapRequest,
  localDeleteItem,
  localGetDashboardData,
  localGetItemById,
  localGetItems,
  localGetSavedItemIds,
  localGetUserItems,
  localToggleSavedItem,
  localUpdateItem,
  localUpdateProfile,
  localUpdateSwapRequestStatus,
} from "@/lib/data/local-store";
import type {
  AuthUser,
  ItemStatus,
  ItemWithOwner,
  Profile,
  SwapRequest,
  SwapRequestStatus,
  SwapRequestWithDetails,
} from "@/types/database";
import type { ItemInput, ProfileInput, SwapRequestInput } from "@/lib/validations";

function mapSupabaseItem(row: Record<string, unknown>): ItemWithOwner {
  const ownerRaw = row.owner as Record<string, unknown> | null;
  return {
    id: String(row.id),
    owner_id: String(row.owner_id),
    title: String(row.title),
    description: String(row.description),
    category: String(row.category),
    condition: row.condition as ItemWithOwner["condition"],
    listing_type: row.listing_type as ItemWithOwner["listing_type"],
    looking_for: row.looking_for ? String(row.looking_for) : null,
    location: String(row.location),
    images: Array.isArray(row.images) ? row.images.map(String) : [],
    status: (row.status as ItemStatus) || "available",
    created_at: String(row.created_at),
    owner: ownerRaw
      ? {
          id: String(ownerRaw.id),
          full_name: String(ownerRaw.full_name || "Community Member"),
          avatar_url: ownerRaw.avatar_url ? String(ownerRaw.avatar_url) : null,
          location: String(ownerRaw.location || ""),
        }
      : {
          id: String(row.owner_id),
          full_name: "Community Member",
          avatar_url: null,
          location: String(row.location || ""),
        },
  };
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  const fallbackName =
    (user.user_metadata?.full_name as string) ||
    (user.user_metadata?.name as string) ||
    user.email?.split("@")[0] ||
    "SwapMate User";

  const fallbackAvatar =
    (user.user_metadata?.avatar_url as string) ||
    (user.user_metadata?.picture as string) ||
    null;

  return {
    id: user.id,
    email: user.email || "",
    profile: profile || {
      id: user.id,
      full_name: fallbackName,
      avatar_url: fallbackAvatar,
      location: "",
      created_at: user.created_at,
    },
  };
}

export async function getItems(filters?: {
  q?: string;
  category?: string;
  condition?: string;
  location?: string;
  sort?: string;
  limit?: number;
}): Promise<ItemWithOwner[]> {
  if (!isSupabaseConfigured()) {
    return localGetItems(filters);
  }

  const supabase = await createClient();
  if (!supabase) return [];

  let query = supabase
    .from("items")
    .select("*, owner:profiles!items_owner_id_fkey(id, full_name, avatar_url, location)");

  if (filters?.category && filters.category !== "All") {
    query = query.eq("category", filters.category);
  }
  if (filters?.condition && filters.condition !== "All") {
    query = query.eq("condition", filters.condition);
  }
  if (filters?.location && filters.location !== "All") {
    query = query.ilike("location", `%${filters.location}%`);
  }
  if (filters?.q) {
    const q = filters.q.trim();
    query = query.or(
      `title.ilike.%${q}%,description.ilike.%${q}%,looking_for.ilike.%${q}%,location.ilike.%${q}%`
    );
  }

  switch (filters?.sort) {
    case "oldest":
      query = query.order("created_at", { ascending: true });
      break;
    case "title":
      query = query.order("title", { ascending: true });
      break;
    default:
      query = query.order("created_at", { ascending: false });
  }

  if (filters?.limit) {
    query = query.limit(filters.limit);
  }

  const { data, error } = await query;
  if (error || !data) {
    return SEED_ITEMS.slice(0, filters?.limit || SEED_ITEMS.length).map((item) => {
      const owner = SEED_PROFILES.find((p) => p.id === item.owner_id)!;
      return {
        ...item,
        owner: {
          id: owner.id,
          full_name: owner.full_name,
          avatar_url: owner.avatar_url,
          location: owner.location,
        },
      };
    });
  }

  return data.map((row) => mapSupabaseItem(row as Record<string, unknown>));
}

export async function getItemById(id: string): Promise<ItemWithOwner | null> {
  if (!isSupabaseConfigured()) {
    return localGetItemById(id);
  }

  const supabase = await createClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("items")
    .select("*, owner:profiles!items_owner_id_fkey(id, full_name, avatar_url, location)")
    .eq("id", id)
    .single();

  if (error || !data) return null;
  return mapSupabaseItem(data as Record<string, unknown>);
}

export async function getUserItems(userId: string): Promise<ItemWithOwner[]> {
  if (!isSupabaseConfigured()) {
    return localGetUserItems(userId);
  }

  const supabase = await createClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("items")
    .select("*, owner:profiles!items_owner_id_fkey(id, full_name, avatar_url, location)")
    .eq("owner_id", userId)
    .order("created_at", { ascending: false });

  if (error || !data) return [];
  return data.map((row) => mapSupabaseItem(row as Record<string, unknown>));
}

export async function createItem(userId: string, input: ItemInput): Promise<ItemWithOwner> {
  if (!isSupabaseConfigured()) {
    return localCreateItem(userId, input);
  }

  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase client unavailable.");

  const { data, error } = await supabase
    .from("items")
    .insert({
      owner_id: userId,
      title: input.title,
      description: input.description,
      category: input.category,
      condition: input.condition,
      listing_type: input.listing_type,
      looking_for: input.looking_for?.trim() || null,
      location: input.location,
      images: input.images,
      status: "available",
    })
    .select("*, owner:profiles!items_owner_id_fkey(id, full_name, avatar_url, location)")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to create listing.");
  return mapSupabaseItem(data as Record<string, unknown>);
}

export async function updateItem(
  userId: string,
  itemId: string,
  input: Partial<ItemInput> & { status?: ItemStatus }
): Promise<ItemWithOwner> {
  if (!isSupabaseConfigured()) {
    return localUpdateItem(userId, itemId, input);
  }

  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase client unavailable.");

  const { data, error } = await supabase
    .from("items")
    .update({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.condition !== undefined ? { condition: input.condition } : {}),
      ...(input.listing_type !== undefined ? { listing_type: input.listing_type } : {}),
      ...(input.looking_for !== undefined
        ? { looking_for: input.looking_for?.trim() || null }
        : {}),
      ...(input.location !== undefined ? { location: input.location } : {}),
      ...(input.images !== undefined ? { images: input.images } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    })
    .eq("id", itemId)
    .eq("owner_id", userId)
    .select("*, owner:profiles!items_owner_id_fkey(id, full_name, avatar_url, location)")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to update listing.");
  return mapSupabaseItem(data as Record<string, unknown>);
}

export async function deleteItem(userId: string, itemId: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    localDeleteItem(userId, itemId);
    return;
  }

  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase client unavailable.");

  const { error } = await supabase
    .from("items")
    .delete()
    .eq("id", itemId)
    .eq("owner_id", userId);

  if (error) throw new Error(error.message);
}

export async function getSavedItemIds(userId: string): Promise<string[]> {
  if (!isSupabaseConfigured()) {
    return localGetSavedItemIds(userId);
  }

  const supabase = await createClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("saved_items")
    .select("item_id")
    .eq("user_id", userId);

  return (data || []).map((row) => String(row.item_id));
}

export async function toggleSavedItem(
  userId: string,
  itemId: string
): Promise<{ saved: boolean }> {
  if (!isSupabaseConfigured()) {
    return localToggleSavedItem(userId, itemId);
  }

  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase client unavailable.");

  const { data: existing } = await supabase
    .from("saved_items")
    .select("item_id")
    .eq("user_id", userId)
    .eq("item_id", itemId)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("saved_items")
      .delete()
      .eq("user_id", userId)
      .eq("item_id", itemId);
    return { saved: false };
  }

  const { error } = await supabase
    .from("saved_items")
    .insert({ user_id: userId, item_id: itemId });
  if (error) throw new Error(error.message);
  return { saved: true };
}

export async function createSwapRequest(
  userId: string,
  input: SwapRequestInput
): Promise<SwapRequest> {
  if (!isSupabaseConfigured()) {
    return localCreateSwapRequest(userId, input);
  }

  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase client unavailable.");

  const { data, error } = await supabase
    .from("swap_requests")
    .insert({
      item_id: input.item_id,
      requester_id: userId,
      offered_item_id: input.offered_item_id || null,
      message: input.message,
      status: "pending",
    })
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to send swap request.");
  return data as SwapRequest;
}

export async function getDashboardData(userId: string): Promise<{
  myListings: ItemWithOwner[];
  incomingRequests: SwapRequestWithDetails[];
  outgoingRequests: SwapRequestWithDetails[];
  savedItems: ItemWithOwner[];
}> {
  if (!isSupabaseConfigured()) {
    return localGetDashboardData(userId);
  }

  const supabase = await createClient();
  if (!supabase) {
    return { myListings: [], incomingRequests: [], outgoingRequests: [], savedItems: [] };
  }

  const myListings = await getUserItems(userId);
  const myIds = myListings.map((i) => i.id);

  const selectReq =
    "*, item:items!swap_requests_item_id_fkey(id, title, images, listing_type, owner_id, location), requester:profiles!swap_requests_requester_id_fkey(id, full_name, avatar_url, location), offered_item:items!swap_requests_offered_item_id_fkey(id, title, images, condition)";

  const [{ data: incoming }, { data: outgoing }, { data: savedRows }] = await Promise.all([
    myIds.length > 0
      ? supabase
          .from("swap_requests")
          .select(selectReq)
          .in("item_id", myIds)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    supabase
      .from("swap_requests")
      .select(selectReq)
      .eq("requester_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("saved_items")
      .select(
        "item:items(*, owner:profiles!items_owner_id_fkey(id, full_name, avatar_url, location))"
      )
      .eq("user_id", userId),
  ]);

  const savedItems = (savedRows || [])
    .map((r) => (r as Record<string, unknown>).item)
    .filter(Boolean)
    .map((item) => mapSupabaseItem(item as Record<string, unknown>));

  return {
    myListings,
    incomingRequests: (incoming || []) as unknown as SwapRequestWithDetails[],
    outgoingRequests: (outgoing || []) as unknown as SwapRequestWithDetails[],
    savedItems,
  };
}

export async function updateSwapRequestStatus(
  userId: string,
  requestId: string,
  status: SwapRequestStatus
): Promise<SwapRequest> {
  if (!isSupabaseConfigured()) {
    return localUpdateSwapRequestStatus(userId, requestId, status);
  }

  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase client unavailable.");

  const { data, error } = await supabase
    .from("swap_requests")
    .update({ status })
    .eq("id", requestId)
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to update request.");

  if (status === "completed") {
    await supabase
      .from("items")
      .update({ status: "swapped" })
      .eq("id", data.item_id)
      .eq("owner_id", userId);
  } else if (status === "accepted") {
    await supabase
      .from("items")
      .update({ status: "pending" })
      .eq("id", data.item_id)
      .eq("owner_id", userId);
  }

  return data as SwapRequest;
}

export async function updateProfile(userId: string, input: ProfileInput): Promise<Profile> {
  if (!isSupabaseConfigured()) {
    return localUpdateProfile(userId, input);
  }

  const supabase = await createClient();
  if (!supabase) throw new Error("Supabase client unavailable.");

  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: userId,
        full_name: input.full_name,
        location: input.location?.trim() || "",
        avatar_url: input.avatar_url?.trim() || null,
      },
      { onConflict: "id" }
    )
    .select("*")
    .single();

  if (error || !data) throw new Error(error?.message || "Failed to update profile.");
  return data as Profile;
}
