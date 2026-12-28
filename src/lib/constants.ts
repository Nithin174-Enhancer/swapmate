import type { ItemCondition, ListingType } from "@/types/database";

export const CATEGORIES = [
  "Electronics",
  "Home & Kitchen",
  "Books & Media",
  "Sports & Outdoors",
  "Music & Instruments",
  "Furniture",
  "Fashion & Accessories",
  "Tools & DIY",
] as const;

export const CONDITIONS: readonly ItemCondition[] = [
  "New",
  "Like New",
  "Good",
  "Fair",
] as const;

export const LISTING_TYPES: readonly ListingType[] = [
  "Swap",
  "Give away",
  "Lend",
] as const;

export const SAMPLE_LOCATIONS = [
  "Portland, OR",
  "Austin, TX",
  "Seattle, WA",
  "Brooklyn, NY",
  "Denver, CO",
  "Chicago, IL",
] as const;

export interface SeedProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  location: string;
  email: string;
}

export interface SeedItem {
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
  status: "available" | "pending" | "swapped" | "given" | "borrowed" | "unavailable";
  created_at: string;
}

export const SEED_PROFILES: SeedProfile[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    full_name: "Maya Lin",
    avatar_url: "/seed/avatar-maya.svg",
    location: "Portland, OR",
    email: "maya@swapmate.local",
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    full_name: "Julian Brooks",
    avatar_url: "/seed/avatar-julian.svg",
    location: "Austin, TX",
    email: "julian@swapmate.local",
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    full_name: "Elena Rostova",
    avatar_url: "/seed/avatar-elena.svg",
    location: "Seattle, WA",
    email: "elena@swapmate.local",
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    full_name: "Marcus Vance",
    avatar_url: "/seed/avatar-marcus.svg",
    location: "Brooklyn, NY",
    email: "marcus@swapmate.local",
  },
];

export const SEED_ITEMS: SeedItem[] = [
  {
    id: "22222222-2222-4222-8222-222222222201",
    owner_id: "11111111-1111-4111-8111-111111111101",
    title: "Breville Bambino Espresso Machine",
    description:
      "Compact stainless-steel espresso maker in great working order. Descaled monthly and includes single/double pressurized baskets, portafilter, and milk frothing pitcher.",
    category: "Home & Kitchen",
    condition: "Like New",
    listing_type: "Swap",
    looking_for: "Burr coffee grinder, pour-over kettle, or quality cookbooks",
    location: "Portland, OR",
    images: ["/seed/espresso.svg"],
    status: "available",
    created_at: "2026-11-28T10:00:00.000Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222202",
    owner_id: "11111111-1111-4111-8111-111111111102",
    title: "Keychron K2 Wireless Mechanical Keyboard",
    description:
      "75% layout mechanical keyboard with tactile brown switches, white backlight, and Mac/Windows keycaps. Barely used since switching to a split ergonomic board.",
    category: "Electronics",
    condition: "Like New",
    listing_type: "Swap",
    looking_for: "USB-C hub, laptop stand, or noise-canceling headphones",
    location: "Austin, TX",
    images: ["/seed/keyboard.svg"],
    status: "available",
    created_at: "2026-11-27T14:30:00.000Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222203",
    owner_id: "11111111-1111-4111-8111-111111111103",
    title: "Yamaha FG800 Acoustic Guitar",
    description:
      "Solid spruce top dreadnought acoustic guitar with warm tone. Includes padded gig bag, capo, and two spare sets of phosphor bronze strings.",
    category: "Music & Instruments",
    condition: "Good",
    listing_type: "Swap",
    looking_for: "MIDI controller keyboard or studio monitor headphones",
    location: "Seattle, WA",
    images: ["/seed/guitar.svg"],
    status: "available",
    created_at: "2026-11-26T09:15:00.000Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222204",
    owner_id: "11111111-1111-4111-8111-111111111104",
    title: "Le Creuset 5.5 Qt Dutch Oven",
    description:
      "Classic enameled cast-iron Dutch oven in deep teal. No chips on the interior enamel, minor wear on base from normal stovetop cooking.",
    category: "Home & Kitchen",
    condition: "Good",
    listing_type: "Swap",
    looking_for: "Stand mixer attachments or Japanese chef knife",
    location: "Brooklyn, NY",
    images: ["/seed/dutch-oven.svg"],
    status: "available",
    created_at: "2026-11-25T16:45:00.000Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222205",
    owner_id: "11111111-1111-4111-8111-111111111101",
    title: "Polaroid Now+ Instant Film Camera",
    description:
      "Gen 2 instant camera with Bluetooth app manual controls and 5 lens filters. Used for one weekend trip; works flawlessly.",
    category: "Electronics",
    condition: "Like New",
    listing_type: "Swap",
    looking_for: "35mm film camera or tripod",
    location: "Portland, OR",
    images: ["/seed/camera.svg"],
    status: "available",
    created_at: "2026-11-24T12:20:00.000Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222206",
    owner_id: "11111111-1111-4111-8111-111111111102",
    title: "REI Half Dome 2-Person Camping Tent",
    description:
      "Lightweight backpacking tent with rainfly, footprint, and aluminum stakes. Clean, waterproof seams intact, ready for spring trails.",
    category: "Sports & Outdoors",
    condition: "Good",
    listing_type: "Lend",
    looking_for: "Happy to lend for weekend hikes; open to swapping for a camp stove",
    location: "Austin, TX",
    images: ["/seed/tent.svg"],
    status: "available",
    created_at: "2026-11-23T18:00:00.000Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222207",
    owner_id: "11111111-1111-4111-8111-111111111103",
    title: "Minimalist Brass & Oak Desk Lamp",
    description:
      "Warm dimmable LED task lamp with solid white oak base and matte brass arm. Adds soft focused light to a study or studio desk.",
    category: "Furniture",
    condition: "New",
    listing_type: "Swap",
    looking_for: "Indoor ceramic planters or floating wall shelves",
    location: "Seattle, WA",
    images: ["/seed/lamp.svg"],
    status: "available",
    created_at: "2026-11-22T11:10:00.000Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222208",
    owner_id: "11111111-1111-4111-8111-111111111104",
    title: "Kindle Paperwhite (11th Gen, 16GB)",
    description:
      "Glare-free 6.8-inch display with adjustable warm light and USB-C charging. Includes dark green fabric magnetic cover.",
    category: "Electronics",
    condition: "Like New",
    listing_type: "Swap",
    looking_for: "Design books, vinyl records, or board games",
    location: "Brooklyn, NY",
    images: ["/seed/kindle.svg"],
    status: "available",
    created_at: "2026-11-21T15:35:00.000Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222209",
    owner_id: "11111111-1111-4111-8111-111111111101",
    title: "Hardcover Design & Architecture Book Bundle",
    description:
      "Set of 4 clean hardcover books on industrial design, typography, and Nordic interiors. No markings or bent corners.",
    category: "Books & Media",
    condition: "Like New",
    listing_type: "Give away",
    looking_for: "Free to a fellow design student or creative neighbor",
    location: "Portland, OR",
    images: ["/seed/books.svg"],
    status: "available",
    created_at: "2026-11-20T09:50:00.000Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222210",
    owner_id: "11111111-1111-4111-8111-111111111102",
    title: "Adjustable Cast Iron Dumbbells (Pair, 5–25 lb)",
    description:
      "Space-saving dial-adjust dumbbell pair with storage trays. Great for apartment home workouts.",
    category: "Sports & Outdoors",
    condition: "Good",
    listing_type: "Swap",
    looking_for: "Yoga mat + blocks, kettlebell, or road bike helmet",
    location: "Austin, TX",
    images: ["/seed/dumbbells.svg"],
    status: "available",
    created_at: "2026-11-19T17:20:00.000Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222211",
    owner_id: "11111111-1111-4111-8111-111111111103",
    title: "Audio-Technica Belt-Drive Turntable",
    description:
      "Fully automatic stereo turntable with built-in phono preamp and dust cover. Needle has fewer than 40 hours of play.",
    category: "Music & Instruments",
    condition: "Like New",
    listing_type: "Swap",
    looking_for: "Bookshelf speakers or vintage analog synth",
    location: "Seattle, WA",
    images: ["/seed/turntable.svg"],
    status: "available",
    created_at: "2026-11-18T13:05:00.000Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222212",
    owner_id: "11111111-1111-4111-8111-111111111104",
    title: "DeWalt 20V Cordless Drill & Driver Kit",
    description:
      "Brushless 1/2-inch cordless drill with two batteries, charger, and soft carrying bag. Ideal for apartment shelving and DIY projects.",
    category: "Tools & DIY",
    condition: "Good",
    listing_type: "Lend",
    looking_for: "Available to borrow for weekend home repairs or trade for a jigsaw",
    location: "Brooklyn, NY",
    images: ["/seed/drill.svg"],
    status: "available",
    created_at: "2026-11-17T08:40:00.000Z",
  },
];
