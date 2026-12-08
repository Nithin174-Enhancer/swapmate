"use client";

import * as React from "react";
import {
  Check,
  Copy,
  Mail,
  MessageCircle,
  Share2,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { buildShareUrls } from "@/lib/utils";

interface ShareButtonProps {
  itemId: string;
  title: string;
  variant?: "default" | "outline" | "ghost" | "secondary";
  size?: "default" | "sm" | "lg" | "icon";
  iconOnly?: boolean;
  className?: string;
}

export function ShareButton({
  itemId,
  title,
  variant = "outline",
  size = "default",
  iconOnly = false,
  className,
}: ShareButtonProps) {
  const [open, setOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [shareUrl, setShareUrl] = React.useState(`/items/${itemId}`);
  const [canWebShare, setCanWebShare] = React.useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen && typeof window !== "undefined") {
      setShareUrl(`${window.location.origin}/items/${itemId}`);
      setCanWebShare(
        typeof navigator !== "undefined" && typeof navigator.share === "function"
      );
    }
    setOpen(nextOpen);
  };

  const links = React.useMemo(
    () => buildShareUrls(shareUrl, title),
    [shareUrl, title]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Link copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  };

  const handleNativeShare = async () => {
    if (!canWebShare) return;
    try {
      await navigator.share({
        title: `${title} on SwapMate`,
        text: `Check out "${title}" on SwapMate!`,
        url: shareUrl,
      });
      setOpen(false);
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        toast.error("Unable to open device share sheet");
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={variant}
          size={size}
          aria-label={`Share ${title}`}
          className={className}
        >
          <Share2 className="h-4 w-4" />
          {!iconOnly && <span>Share</span>}
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share this item</DialogTitle>
          <DialogDescription>
            Send &ldquo;{title}&rdquo; to friends or neighbors looking to swap.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 pt-1">
          <Input
            readOnly
            value={shareUrl}
            aria-label="Shareable item link"
            className="text-xs text-stone-600 dark:text-stone-300"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={handleCopy}
            className="shrink-0 gap-1.5"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#0D9488]" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy
              </>
            )}
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <a
            href={links.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2.5 rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-50 dark:border-stone-800 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <MessageCircle className="h-4 w-4 text-emerald-600" />
            WhatsApp
          </a>
          <a
            href={links.twitter}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2.5 rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-50 dark:border-stone-800 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <span className="flex h-4 w-4 items-center justify-center font-bold text-stone-900 dark:text-stone-100">
              𝕏
            </span>
            X / Twitter
          </a>
          <a
            href={links.facebook}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2.5 rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-50 dark:border-stone-800 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">
              f
            </span>
            Facebook
          </a>
          <a
            href={links.email}
            className="flex items-center gap-2.5 rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-50 dark:border-stone-800 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <Mail className="h-4 w-4 text-stone-600 dark:text-stone-400" />
            Email
          </a>
        </div>

        {canWebShare && (
          <Button
            type="button"
            variant="outline"
            onClick={handleNativeShare}
            className="mt-1 w-full gap-2"
          >
            <Smartphone className="h-4 w-4 text-[#0D9488]" />
            Share via device menu
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
