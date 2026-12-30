import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/utils";
import { SwapWorkflowError, toSwapWorkflowError } from "@/lib/swap-errors";
import {
  localCreateItem,
  localCreateSwapRequest,
  localDeleteItem,
  localGetDashboardData,
  localGetItemById,
  localGetItems,
  localGetSavedItemIds,
  localGetUserItems,
  localPerformSwapAction,
  localToggleSavedItem,
  localUpdateItem,
  localUpdateProfile,
} from "@/lib/data/local-store";
import type {
  AuthUser,
  ItemStatus,
  ItemWithOwner,
  Profile,
  SwapAction,
  SwapRequest,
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
    throw new Error(error?.message || "Failed to load marketplace items.");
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

  const patchFields: Record<string, unknown> = {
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
  };

  const hasEditableFields = Object.keys(patchFields).length > 0;
  if (hasEditableFields && input.status !== undefined) {
    throw new SwapWorkflowError(
      "Update item details and availability status in separate requests so changes are applied atomically.",
      400
    );
  }

  let updatedItem: ItemWithOwner | null = null;

  if (hasEditableFields) {
    const { data, error } = await supabase
      .from("items")
      .update(patchFields)
      .eq("id", itemId)
      .eq("owner_id", userId)
      .select("*, owner:profiles!items_owner_id_fkey(id, full_name, avatar_url, location)")
      .single();

    if (error || !data) {
      throw toSwapWorkflowError(error, "Failed to update listing.");
    }
    updatedItem = mapSupabaseItem(data as Record<string, unknown>);
  } else if (input.status !== undefined) {
    const { error: statusError } = await supabase.rpc("set_item_availability", {
      p_item_id: itemId,
      p_status: input.status,
    });

    if (statusError) {
      throw toSwapWorkflowError(statusError, "Failed to update listing status.");
    }

    updatedItem = await getItemById(itemId);
  }

  if (!updatedItem) {
    updatedItem = await getItemById(itemId);
  }
  if (!updatedItem) {
    throw new SwapWorkflowError("Item not found.", 404);
  }

  return updatedItem;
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

  if (error) {
    throw toSwapWorkflowError(error, "Failed to delete listing.");
  }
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

function mapSupabaseSwapRequest(row: Record<string, unknown>): SwapRequestWithDetails {
  const itemRaw = (row.item || {}) as Record<string, unknown>;
  const ownerRaw = itemRaw.owner as Record<string, unknown> | null | undefined;
  const requesterRaw = (row.requester || {}) as Record<string, unknown>;
  const offeredRaw = row.offered_item as Record<string, unknown> | null | undefined;

  const owner = ownerRaw
    ? {
        id: String(ownerRaw.id),
        full_name: String(ownerRaw.full_name || "Community Member"),
        avatar_url: ownerRaw.avatar_url ? String(ownerRaw.avatar_url) : null,
        location: String(ownerRaw.location || ""),
      }
    : undefined;

  const createdAt = String(row.created_at);

  return {
    id: String(row.id),
    item_id: String(row.item_id),
    requester_id: String(row.requester_id),
    offered_item_id: row.offered_item_id ? String(row.offered_item_id) : null,
    request_type: (row.request_type || itemRaw.listing_type || "Swap") as SwapRequest["request_type"],
    message: String(row.message || ""),
    status: row.status as SwapRequest["status"],
    created_at: createdAt,
    expires_at: row.expires_at ? String(row.expires_at) : null,
    owner_handover_confirmed_at: row.owner_handover_confirmed_at
      ? String(row.owner_handover_confirmed_at)
      : null,
    requester_handover_confirmed_at: row.requester_handover_confirmed_at
      ? String(row.requester_handover_confirmed_at)
      : null,
    owner_return_confirmed_at: row.owner_return_confirmed_at
      ? String(row.owner_return_confirmed_at)
      : null,
    requester_return_confirmed_at: row.requester_return_confirmed_at
      ? String(row.requester_return_confirmed_at)
      : null,
    completed_at: row.completed_at ? String(row.completed_at) : null,
    expired_at: row.expired_at ? String(row.expired_at) : null,
    item: {
      id: String(itemRaw.id || row.item_id),
      title: String(itemRaw.title || "Item"),
      images: Array.isArray(itemRaw.images) ? itemRaw.images.map(String) : [],
      listing_type: (itemRaw.listing_type || row.request_type || "Swap") as SwapRequest["request_type"],
      owner_id: String(itemRaw.owner_id || ""),
      location: String(itemRaw.location || ""),
      status: (itemRaw.status as ItemStatus) || "available",
      owner,
    },
    requester: {
      id: String(requesterRaw.id || row.requester_id),
      full_name: String(requesterRaw.full_name || "Community Member"),
      avatar_url: requesterRaw.avatar_url ? String(requesterRaw.avatar_url) : null,
      location: String(requesterRaw.location || ""),
    },
    offered_item: offeredRaw
      ? {
          id: String(offeredRaw.id),
          title: String(offeredRaw.title || "Offered item"),
          images: Array.isArray(offeredRaw.images) ? offeredRaw.images.map(String) : [],
          condition: offeredRaw.condition as ItemWithOwner["condition"],
          status: (offeredRaw.status as ItemStatus) || "available",
        }
      : null,
    owner,
  };
}

export async function createSwapRequest(
  userId: string,
  input: SwapRequestInput
): Promise<SwapRequest> {
  if (!isSupabaseConfigured()) {
    try {
      return localCreateSwapRequest(userId, input);
    } catch (err) {
      throw toSwapWorkflowError(err, "Failed to send swap request.");
    }
  }

  const supabase = await createClient();
  if (!supabase) throw new SwapWorkflowError("Supabase client unavailable.", 503);

  const target = await getItemById(input.item_id);
  if (!target) {
    throw new SwapWorkflowError("Requested item not found.", 404);
  }
  if (target.owner_id === userId) {
    throw new SwapWorkflowError("You cannot send a request on your own item.", 400);
  }
  if (target.status !== "available") {
    throw new SwapWorkflowError("This item is not currently available.", 409);
  }

  const offeredItemId = input.offered_item_id?.trim() || null;

  if (target.listing_type === "Swap") {
    if (!offeredItemId) {
      throw new SwapWorkflowError(
        "A Swap request requires selecting one of your available items to offer.",
        400
      );
    }
    if (offeredItemId === target.id) {
      throw new SwapWorkflowError("You cannot offer the same item.", 400);
    }
    const offered = await getItemById(offeredItemId);
    if (!offered) {
      throw new SwapWorkflowError("Offered item not found.", 404);
    }
    if (offered.owner_id !== userId) {
      throw new SwapWorkflowError("You can only offer an item that you own.", 403);
    }
    if (offered.status !== "available") {
      throw new SwapWorkflowError("Your offered item is not currently available.", 409);
    }
  } else if (offeredItemId) {
    throw new SwapWorkflowError(
      "An offered item can only be attached to Swap requests.",
      400
    );
  }

  const { data, error } = await supabase
    .from("swap_requests")
    .insert({
      item_id: input.item_id,
      requester_id: userId,
      offered_item_id: offeredItemId,
      message: input.message,
      status: "pending",
    })
    .select("*")
    .single();

  if (error || !data) {
    throw toSwapWorkflowError(error, "Failed to send swap request.");
  }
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
    "*, item:items!swap_requests_item_id_fkey(id, title, images, listing_type, owner_id, location, status, owner:profiles!items_owner_id_fkey(id, full_name, avatar_url, location)), requester:profiles!swap_requests_requester_id_fkey(id, full_name, avatar_url, location), offered_item:items!swap_requests_offered_item_id_fkey(id, title, images, condition, status)";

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
    incomingRequests: (incoming || []).map((row) =>
      mapSupabaseSwapRequest(row as Record<string, unknown>)
    ),
    outgoingRequests: (outgoing || []).map((row) =>
      mapSupabaseSwapRequest(row as Record<string, unknown>)
    ),
    savedItems,
  };
}

export async function performSwapAction(
  userId: string,
  requestId: string,
  action: SwapAction
): Promise<SwapRequest> {
  if (!isSupabaseConfigured()) {
    try {
      return localPerformSwapAction(userId, requestId, action);
    } catch (err) {
      throw toSwapWorkflowError(err, "Failed to update request.");
    }
  }

  const supabase = await createClient();
  if (!supabase) throw new SwapWorkflowError("Supabase client unavailable.", 503);

  const { data, error } = await supabase.rpc("perform_swap_action", {
    p_request_id: requestId,
    p_action: action,
  });

  if (error || !data) {
    throw toSwapWorkflowError(error, "Failed to update request.");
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
