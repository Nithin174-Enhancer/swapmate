export type ItemCondition = "New" | "Like New" | "Good" | "Fair";

export type ListingType = "Swap" | "Give away" | "Lend";

export type ItemStatus = "available" | "pending" | "swapped" | "unavailable";

export type SwapRequestStatus =
  | "pending"
  | "accepted"
  | "declined"
  | "completed"
  | "cancelled";

export interface Profile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  location: string;
  created_at: string;
}

export interface Item {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  category: string;
  condition: ItemCondition;
  listing_type: ListingType;
  looking_for: string | null;
  location: string;
  images: string[];
  status: ItemStatus;
  created_at: string;
}

export interface ItemWithOwner extends Item {
  owner: Pick<Profile, "id" | "full_name" | "avatar_url" | "location">;
}

export interface SwapRequest {
  id: string;
  item_id: string;
  requester_id: string;
  offered_item_id: string | null;
  message: string;
  status: SwapRequestStatus;
  created_at: string;
}

export interface SwapRequestWithDetails extends SwapRequest {
  item: Pick<Item, "id" | "title" | "images" | "listing_type" | "owner_id" | "location">;
  requester: Pick<Profile, "id" | "full_name" | "avatar_url" | "location">;
  offered_item: Pick<Item, "id" | "title" | "images" | "condition"> | null;
  owner?: Pick<Profile, "id" | "full_name" | "avatar_url" | "location">;
}

export interface SavedItem {
  user_id: string;
  item_id: string;
  created_at: string;
}

export interface AuthUser {
  id: string;
  email: string;
  profile: Profile;
}
