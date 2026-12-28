import { z } from "zod";
import { CATEGORIES, CONDITIONS, LISTING_TYPES } from "@/lib/constants";

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export const signupSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(80, "Full name is too long."),
    email: z.string().trim().email("Please enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Za-z]/, "Include at least one letter.")
      .regex(/\d/, "Include at least one number."),
    confirmPassword: z.string(),
    acceptTerms: z.boolean().refine((val) => val === true, {
      message: "You must accept the terms to create an account.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export const itemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(100, "Title must be 100 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(10, "Tell neighbors a little more (at least 10 characters).")
    .max(1500, "Description must be 1500 characters or fewer."),
  category: z.enum(CATEGORIES, {
    message: "Please select a category.",
  }),
  condition: z.enum(CONDITIONS as unknown as [string, ...string[]], {
    message: "Please select the item condition.",
  }),
  listing_type: z.enum(LISTING_TYPES as unknown as [string, ...string[]], {
    message: "Please select a listing type.",
  }),
  looking_for: z
    .string()
    .trim()
    .max(200, "Keep 'Looking for' under 200 characters.")
    .optional()
    .or(z.literal("")),
  location: z
    .string()
    .trim()
    .min(2, "Please provide a neighborhood or city.")
    .max(80, "Location is too long."),
  images: z
    .array(z.string().min(1))
    .min(1, "Please add at least 1 image of your item.")
    .max(5, "You can upload up to 5 images."),
});

export const swapRequestSchema = z.object({
  item_id: z.string().min(1),
  offered_item_id: z.string().min(1).optional().nullable(),
  message: z
    .string()
    .trim()
    .min(4, "Add a short friendly note (at least 4 characters).")
    .max(500, "Message must be 500 characters or fewer."),
});

export const swapActionSchema = z.object({
  action: z.enum([
    "accept",
    "decline",
    "cancel",
    "confirm_handover",
    "confirm_return",
  ]),
});

export const profileSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name is too long."),
  location: z
    .string()
    .trim()
    .max(80, "Location is too long.")
    .optional()
    .or(z.literal("")),
  avatar_url: z.string().trim().optional().or(z.literal("")),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ItemInput = z.infer<typeof itemSchema>;
export type SwapRequestInput = z.infer<typeof swapRequestSchema>;
export type SwapActionInput = z.infer<typeof swapActionSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
