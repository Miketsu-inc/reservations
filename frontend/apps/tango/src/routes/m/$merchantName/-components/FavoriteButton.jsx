import { FavouriteIcon } from "@hugeicons/core-free-icons";
import {
  Icon,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@reservations/components";
import {
  favoriteMutations,
  favoriteQueries,
} from "@reservations/tango/api/favorites";
import { useToast } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";

function withConditionalTooltip(condition, content, children) {
  if (!condition) return children;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>{content}</TooltipContent>
    </Tooltip>
  );
}

export default function FavoriteButton({ merchantId, locationId, styles }) {
  const { showToast } = useToast();

  const { data: favoriteData } = useQuery({
    ...favoriteQueries.status(merchantId, locationId),
    enabled: Boolean(merchantId && locationId),
  });

  const isFavorite = favoriteData?.is_favorite;
  const addFavorite = useMutation(favoriteMutations.add());
  const removeFavorite = useMutation(favoriteMutations.remove());
  const isToggling = addFavorite.isPending || removeFavorite.isPending;

  function handleToggleFavorite() {
    if (!favoriteData?.is_authenticated) {
      showToast({
        message: "Please log in to save this merchant to your favorites",
        variant: "info",
      });
      return;
    }

    if (!merchantId || !locationId || isToggling) return;

    const toggle = isFavorite ? removeFavorite : addFavorite;
    toggle.mutate(
      { merchantId, locationId },
      {
        onError: () =>
          showToast({ message: "Failed to update favorite", variant: "error" }),
      }
    );
  }

  return withConditionalTooltip(
    !favoriteData?.is_authenticated,
    "Log in to save favorites",
    <button
      className={`group cursor-pointer transition-all duration-200
        active:scale-95 disabled:pointer-events-none disabled:opacity-50
        ${styles || ""}`}
      onClick={handleToggleFavorite}
      disabled={isToggling}
      aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
    >
      <Icon
        icon={FavouriteIcon}
        styles={`size-5 transition-all duration-200 group-hover:scale-105 ${
          isFavorite
            ? "text-danger fill-danger "
            : "text-fg group-hover:text-fg-danger "
          }`}
      />
    </button>
  );
}
