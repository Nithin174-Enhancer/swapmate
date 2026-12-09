import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SEED_ITEMS, SEED_PROFILES } from "@/lib/constants";
import type {
  Item,
  ItemStatus,
  ItemWithOwner,
  Profile,
  SavedItem,
  SwapRequest,
  SwapRequestStatus,
  SwapRequestWithDetails,
} from "@/types/database";
import type { ItemInput, ProfileInput, SwapRequestInput } from "@/lib/validations";

interface LocalDbState {
  profiles: Profile[];
  items: Item[];
  swap_requests: SwapRequest[];
  saved_items: SavedItem[];
}

const DB_FILE = path.join(os.tmpdir(), "swapmate-local-items-v1.json");

function createInitialDb(): LocalDbState {
  const profiles: Profile[] = SEED_PROFILES.map((p) => ({
    id: p.id,
    full_name: p.full_name,
    avatar_url: p.avatar_url,
    location: p.location,
    created_at: "2026-11-15T10:00:00.000Z",
  }));

  const items: Item[] = SEED_ITEMS.map((item) => ({ ...item }));

  return { profiles, items, swap_requests: [], saved_items: [] };
}

function readDb(): LocalDbState {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const initial = createInitialDb();
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
      return initial;
    }
    const raw = fs.readFileSync(DB_FILE, "utf8");
    return JSON.parse(raw) as LocalDbState;
  } catch {
    const initial = createInitialDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
}

function writeDb(state: LocalDbState): void {
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), "utf8");
}

function attachOwner(item: Item, profiles: Profile[]): ItemWithOwner {
  const owner = profiles.find((p) => p.id === item.owner_id);
  return {
    ...item,
    owner: owner
      ? {
          id: owner.id,
          full_name: owner.full_name,
          avatar_url: owner.avatar_url,
          location: owner.location,
        }
      : {
          id: item.owner_id,
          full_name: "Community Member",
          avatar_url: null,
          location: item.location,
        },
  };
}

export function localGetItems(filters?: {
  q?: string;
  category?: string;
  condition?: string;
  location?: string;
  sort?: string;
  limit?: number;
}): ItemWithOwner[] {
  const db = readDb();
  let list = db.items.map((item) => attachOwner(item, db.profiles));

  if (filters?.q) {
    const q = filters.q.trim().toLowerCase();
    list = list.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        (i.looking_for && i.looking_for.toLowerCase().includes(q)) ||
        i.location.toLowerCase().includes(q)
    );
  }

  if (filters?.category && filters.category !== "All") {
    list = list.filter((i) => i.category === filters.category);
  }

  if (filters?.condition && filters.condition !== "All") {
    list = list.filter((i) => i.condition === filters.condition);
  }

  if (filters?.location && filters.location !== "All") {
    const loc = filters.location.trim().toLowerCase();
    list = list.filter((i) => i.location.toLowerCase().includes(loc));
  }

  switch (filters?.sort) {
    case "oldest":
      list.sort((a, b) => a.created_at.localeCompare(b.created_at));
      break;
    case "title":
      list.sort((a, b) => a.title.localeCompare(b.title));
      break;
    default:
      list.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  if (filters?.limit && filters.limit > 0) {
    list = list.slice(0, filters.limit);
  }

  return list;
}

export function localGetItemById(id: string): ItemWithOwner | null {
  const db = readDb();
  const found = db.items.find((i) => i.id === id);
  return found ? attachOwner(found, db.profiles) : null;
}

export function localGetUserItems(userId: string): ItemWithOwner[] {
  const db = readDb();
  return db.items
    .filter((i) => i.owner_id === userId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((i) => attachOwner(i, db.profiles));
}

export function localCreateItem(userId: string, input: ItemInput): ItemWithOwner {
  const db = readDb();
  const item: Item = {
    id: crypto.randomUUID(),
    owner_id: userId,
    title: input.title,
    description: input.description,
    category: input.category,
    condition: input.condition as Item["condition"],
    listing_type: input.listing_type as Item["listing_type"],
    looking_for: input.looking_for?.trim() || null,
    location: input.location,
    images: input.images,
    status: "available",
    created_at: new Date().toISOString(),
  };
  db.items.unshift(item);
  writeDb(db);
  return attachOwner(item, db.profiles);
}

export function localUpdateItem(
  userId: string,
  itemId: string,
  input: Partial<ItemInput> & { status?: ItemStatus }
): ItemWithOwner {
  const db = readDb();
  const idx = db.items.findIndex((i) => i.id === itemId);
  if (idx === -1) throw new Error("Item not found.");
  if (db.items[idx].owner_id !== userId) throw new Error("Not authorized to edit this item.");

  const current = db.items[idx];
  const updated: Item = {
    ...current,
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    ...(input.category !== undefined ? { category: input.category } : {}),
    ...(input.condition !== undefined ? { condition: input.condition as Item["condition"] } : {}),
    ...(input.listing_type !== undefined
      ? { listing_type: input.listing_type as Item["listing_type"] }
      : {}),
    ...(input.looking_for !== undefined
      ? { looking_for: input.looking_for?.trim() || null }
      : {}),
    ...(input.location !== undefined ? { location: input.location } : {}),
    ...(input.images !== undefined ? { images: input.images } : {}),
    ...(input.status !== undefined ? { status: input.status } : {}),
  };

  db.items[idx] = updated;
  writeDb(db);
  return attachOwner(updated, db.profiles);
}

export function localDeleteItem(userId: string, itemId: string): void {
  const db = readDb();
  const item = db.items.find((i) => i.id === itemId);
  if (!item) throw new Error("Item not found.");
  if (item.owner_id !== userId) throw new Error("Not authorized to delete this item.");

  db.items = db.items.filter((i) => i.id !== itemId);
  db.swap_requests = db.swap_requests.filter((r) => r.item_id !== itemId);
  db.saved_items = db.saved_items.filter((s) => s.item_id !== itemId);
  writeDb(db);
}

export function localGetSavedItemIds(userId: string): string[] {
  const db = readDb();
  return db.saved_items.filter((s) => s.user_id === userId).map((s) => s.item_id);
}

export function localToggleSavedItem(userId: string, itemId: string): { saved: boolean } {
  const db = readDb();
  const idx = db.saved_items.findIndex(
    (s) => s.user_id === userId && s.item_id === itemId
  );
  if (idx >= 0) {
    db.saved_items.splice(idx, 1);
    writeDb(db);
    return { saved: false };
  }
  db.saved_items.push({
    user_id: userId,
    item_id: itemId,
    created_at: new Date().toISOString(),
  });
  writeDb(db);
  return { saved: true };
}

export function localCreateSwapRequest(
  userId: string,
  input: SwapRequestInput
): SwapRequest {
  const db = readDb();
  const item = db.items.find((i) => i.id === input.item_id);
  if (!item) throw new Error("Item not found.");
  if (item.owner_id === userId) throw new Error("You cannot request a swap on your own item.");

  const req: SwapRequest = {
    id: crypto.randomUUID(),
    item_id: input.item_id,
    requester_id: userId,
    offered_item_id: input.offered_item_id || null,
    message: input.message,
    status: "pending",
    created_at: new Date().toISOString(),
  };

  db.swap_requests.unshift(req);
  writeDb(db);
  return req;
}

function hydrateSwapRequest(req: SwapRequest, db: LocalDbState): SwapRequestWithDetails | null {
  const item = db.items.find((i) => i.id === req.item_id);
  const requester = db.profiles.find((p) => p.id === req.requester_id);
  if (!item || !requester) return null;

  const owner = db.profiles.find((p) => p.id === item.owner_id);
  const offered = req.offered_item_id
    ? db.items.find((i) => i.id === req.offered_item_id) || null
    : null;

  return {
    ...req,
    item: {
      id: item.id,
      title: item.title,
      images: item.images,
      listing_type: item.listing_type,
      owner_id: item.owner_id,
      location: item.location,
    },
    requester: {
      id: requester.id,
      full_name: requester.full_name,
      avatar_url: requester.avatar_url,
      location: requester.location,
    },
    offered_item: offered
      ? {
          id: offered.id,
          title: offered.title,
          images: offered.images,
          condition: offered.condition,
        }
      : null,
    owner: owner
      ? {
          id: owner.id,
          full_name: owner.full_name,
          avatar_url: owner.avatar_url,
          location: owner.location,
        }
      : undefined,
  };
}

export function localGetDashboardData(userId: string) {
  const db = readDb();
  const myListings = db.items
    .filter((i) => i.owner_id === userId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((i) => attachOwner(i, db.profiles));

  const myListingIds = new Set(myListings.map((i) => i.id));

  const incomingRequests = db.swap_requests
    .filter((r) => myListingIds.has(r.item_id))
    .map((r) => hydrateSwapRequest(r, db))
    .filter((r): r is SwapRequestWithDetails => r !== null);

  const outgoingRequests = db.swap_requests
    .filter((r) => r.requester_id === userId)
    .map((r) => hydrateSwapRequest(r, db))
    .filter((r): r is SwapRequestWithDetails => r !== null);

  const savedIds = new Set(
    db.saved_items.filter((s) => s.user_id === userId).map((s) => s.item_id)
  );
  const savedItems = db.items
    .filter((i) => savedIds.has(i.id))
    .map((i) => attachOwner(i, db.profiles));

  return { myListings, incomingRequests, outgoingRequests, savedItems };
}

export function localUpdateSwapRequestStatus(
  userId: string,
  requestId: string,
  status: SwapRequestStatus
): SwapRequest {
  const db = readDb();
  const idx = db.swap_requests.findIndex((r) => r.id === requestId);
  if (idx === -1) throw new Error("Swap request not found.");

  const req = db.swap_requests[idx];
  const item = db.items.find((i) => i.id === req.item_id);
  if (!item) throw new Error("Associated item not found.");

  const isOwner = item.owner_id === userId;
  const isRequester = req.requester_id === userId;
  if (!isOwner && !isRequester) throw new Error("Not authorized.");

  if ((status === "accepted" || status === "declined") && !isOwner) {
    throw new Error("Only the item owner can accept or decline this request.");
  }

  req.status = status;
  if (status === "completed") {
    item.status = "swapped";
  } else if (status === "accepted") {
    item.status = "pending";
  }

  writeDb(db);
  return req;
}

export function localUpdateProfile(userId: string, input: ProfileInput): Profile {
  const db = readDb();
  const idx = db.profiles.findIndex((p) => p.id === userId);
  if (idx === -1) throw new Error("Profile not found.");

  db.profiles[idx] = {
    ...db.profiles[idx],
    full_name: input.full_name,
    location: input.location?.trim() || "",
    avatar_url: input.avatar_url?.trim() || null,
  };
  writeDb(db);
  return db.profiles[idx];
}
