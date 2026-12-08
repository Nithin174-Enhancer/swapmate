import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { cookies } from "next/headers";
import { SEED_ITEMS, SEED_PROFILES } from "@/lib/constants";
import { DEMO_SESSION_COOKIE } from "@/lib/supabase/middleware";
import type {
  AuthUser,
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

interface DemoUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  verified: boolean;
  verificationToken: string | null;
}

interface LocalDbState {
  users: DemoUserRecord[];
  profiles: Profile[];
  items: Item[];
  swap_requests: SwapRequest[];
  saved_items: SavedItem[];
}

const DB_FILE = path.join(os.tmpdir(), "swapmate-demo-db-v1.json");
const SESSION_SECRET =
  process.env.SWAPMATE_DEMO_SECRET || "swapmate-local-dev-secret-change-in-prod";

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function signDemoSession(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ userId, iat: Date.now() }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifyDemoSessionToken(token: string | undefined): { userId: string } | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expected = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("hex");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof parsed?.userId === "string" ? { userId: parsed.userId } : null;
  } catch {
    return null;
  }
}

function createInitialDb(): LocalDbState {
  const defaultHash = hashPassword("SwapMate123!");
  const users: DemoUserRecord[] = SEED_PROFILES.map((p) => ({
    id: p.id,
    email: p.email,
    passwordHash: defaultHash,
    verified: true,
    verificationToken: null,
  }));

  const profiles: Profile[] = SEED_PROFILES.map((p) => ({
    id: p.id,
    full_name: p.full_name,
    avatar_url: p.avatar_url,
    location: p.location,
    created_at: "2026-11-15T10:00:00.000Z",
  }));

  const items: Item[] = SEED_ITEMS.map((item) => ({ ...item }));

  const swap_requests: SwapRequest[] = [
    {
      id: "33333333-3333-4333-8333-333333333301",
      item_id: "22222222-2222-4222-8222-222222222201",
      requester_id: "11111111-1111-4111-8111-111111111102",
      offered_item_id: "22222222-2222-4222-8222-222222222202",
      message: "Hi Maya! Would love to trade my Keychron K2 for the Breville espresso machine.",
      status: "pending",
      created_at: "2026-11-29T12:00:00.000Z",
    },
  ];

  const saved_items: SavedItem[] = [
    {
      user_id: "11111111-1111-4111-8111-111111111101",
      item_id: "22222222-2222-4222-8222-222222222204",
      created_at: "2026-11-29T11:00:00.000Z",
    },
  ];

  return { users, profiles, items, swap_requests, saved_items };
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

export async function localGetCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(DEMO_SESSION_COOKIE)?.value;
  const session = verifyDemoSessionToken(token);
  if (!session) return null;

  const db = readDb();
  const user = db.users.find((u) => u.id === session.userId);
  const profile = db.profiles.find((p) => p.id === session.userId);
  if (!user || !profile) return null;

  return { id: user.id, email: user.email, profile };
}

export function localSignUp(params: {
  fullName: string;
  email: string;
  password: string;
}): { user: AuthUser; verificationToken: string } {
  const db = readDb();
  const normalizedEmail = params.email.trim().toLowerCase();
  const existing = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (existing) {
    throw new Error("An account with this email already exists.");
  }

  const id = crypto.randomUUID();
  const verificationToken = crypto.randomBytes(24).toString("hex");
  const now = new Date().toISOString();

  const newUser: DemoUserRecord = {
    id,
    email: normalizedEmail,
    passwordHash: hashPassword(params.password),
    verified: false,
    verificationToken,
  };

  const newProfile: Profile = {
    id,
    full_name: params.fullName.trim(),
    avatar_url: null,
    location: "",
    created_at: now,
  };

  db.users.push(newUser);
  db.profiles.push(newProfile);
  writeDb(db);

  return {
    user: { id, email: normalizedEmail, profile: newProfile },
    verificationToken,
  };
}

export function localVerifyEmail(token: string): AuthUser {
  const db = readDb();
  const user = db.users.find((u) => u.verificationToken === token);
  if (!user) {
    throw new Error("Invalid or expired verification link.");
  }
  user.verified = true;
  user.verificationToken = null;
  writeDb(db);

  const profile = db.profiles.find((p) => p.id === user.id)!;
  return { id: user.id, email: user.email, profile };
}

export function localLogin(email: string, password: string): AuthUser {
  const db = readDb();
  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw new Error("Invalid email or password.");
  }
  if (!user.verified) {
    throw new Error("Please verify your email before logging in.");
  }

  const profile = db.profiles.find((p) => p.id === user.id)!;
  return { id: user.id, email: user.email, profile };
}

export function localGoogleLogin(): AuthUser {
  const db = readDb();
  const googleEmail = "alex.rivera@swapmate.local";
  let user = db.users.find((u) => u.email === googleEmail);
  if (!user) {
    const id = crypto.randomUUID();
    user = {
      id,
      email: googleEmail,
      passwordHash: hashPassword(crypto.randomBytes(16).toString("hex")),
      verified: true,
      verificationToken: null,
    };
    const profile: Profile = {
      id,
      full_name: "Alex Rivera",
      avatar_url: null,
      location: "Portland, OR",
      created_at: new Date().toISOString(),
    };
    db.users.push(user);
    db.profiles.push(profile);
    writeDb(db);
  }
  const profile = db.profiles.find((p) => p.id === user.id)!;
  return { id: user.id, email: user.email, profile };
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
