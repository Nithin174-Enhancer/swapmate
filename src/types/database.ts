export type ItemCondition = "New" | "Like New" | "Good" | "Fair";

export type ListingType = "Swap" | "Give away" | "Lend";

export type ItemStatus =
  | "available"
  | "pending"
  | "swapped"
  | "given"
  | "borrowed"
  | "unavailable";

export type SwapRequestStatus =
  | "pending"
  | "accepted"
  | "borrowed"
  | "declined"
  | "completed"
  | "cancelled";

export type SwapAction =
  | "accept"
  | "decline"
  | "cancel"
  | "confirm_handover"
  | "confirm_return";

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
  request_type: ListingType;
  message: string;
  status: SwapRequestStatus;
  created_at: string;
  expires_at: string | null;
  owner_handover_confirmed_at: string | null;
  requester_handover_confirmed_at: string | null;
  owner_return_confirmed_at: string | null;
  requester_return_confirmed_at: string | null;
  completed_at: string | null;
  expired_at: string | null;
}

export interface SwapRequestWithDetails extends SwapRequest {
  item: Pick<
    Item,
    "id" | "title" | "images" | "listing_type" | "owner_id" | "location" | "status"
  > & {
    owner?: Pick<Profile, "id" | "full_name" | "avatar_url" | "location">;
  };
  requester: Pick<Profile, "id" | "full_name" | "avatar_url" | "location">;
  offered_item: Pick<Item, "id" | "title" | "images" | "condition" | "status"> | null;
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
