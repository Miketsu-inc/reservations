import { FavouriteIcon, Location01Icon } from "@hugeicons/core-free-icons";
import {
  Button,
  Icon,
  Loading,
  SearchInput,
  ServerError,
} from "@reservations/components";
import { removeFavorite, useToast } from "@reservations/lib";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import RatingSummary from "../../m/$merchantName/-components/RatingSummary";

async function fetchFavorites() {
  const response = await fetch("/api/v1/favorites", {
    method: "GET",
    headers: {
      Accept: "application/json",
      "content-type": "application/json",
    },
  });

  const result = await response.json();
  if (!response.ok) {
    throw result.error;
  } else {
    return result.data;
  }
}

function favoritesQueryOptions() {
  return queryOptions({
    queryKey: ["favourites"],
    queryFn: fetchFavorites,
  });
}

export const Route = createFileRoute("/_authenticated/_navigation/favorites")({
  loader: async ({ context: { queryClient } }) => {
    await queryClient.query({
      ...favoritesQueryOptions(),
      staleTime: "static",
    });
  },
  pendingComponent: Loading,
  errorComponent: ({ error }) => <ServerError error={error.message} />,
  component: FavoritesPage,
});

function FavoritesPage() {
  const [searchText, setSearchText] = useState("");
  const [removingId, setRemovingId] = useState(null);
  const { data: favorites } = useSuspenseQuery(favoritesQueryOptions());
  const { queryClient } = Route.useRouteContext();
  const { showToast } = useToast();

  async function handleRemoveFavorite(merchantId, locationId) {
    if (removingId) return;
    try {
      setRemovingId(locationId);

      await removeFavorite(merchantId, locationId);

      await queryClient.invalidateQueries({ queryKey: ["favourites"] });
    } catch {
      showToast({ message: "Failed to remove favorite", variant: "error" });
    } finally {
      setRemovingId(null);
    }
  }

  const filteredFavorites = favorites.filter((fav) => {
    if (!searchText?.trim()) return true;
    const query = searchText.toLowerCase();
    return (
      fav.merchant_name?.toLowerCase().includes(query) ||
      fav.formatted_location?.toLowerCase().includes(query)
    );
  });

  return (
    <div className="flex justify-center">
      <div className="flex w-full max-w-2xl flex-col justify-center">
        <div className="flex flex-row items-center justify-between pt-4 pb-6">
          <h1 className="text-xl font-semibold">Favorites</h1>
          {favorites.length > 0 && (
            <SearchInput
              styles="w-40! md:w-60!"
              searchText={searchText}
              onChange={setSearchText}
            />
          )}
        </div>

        {favorites.length === 0 ? (
          <div
            className="flex h-full flex-col items-center justify-center py-16
              text-center"
          >
            <div
              className="bg-primary-subtle text-fg-primary mb-4 rounded-full
                p-3"
            >
              <Icon icon={FavouriteIcon} styles="size-7" />
            </div>
            <p className="font-semibold">You do not have any favorites</p>
            <p className="text-fg-muted mt-1 max-w-sm text-sm">
              Explore businesses and tap the heart icon on any merchant page to
              save them here for quick access.
            </p>
            <Link to="/home" className="mt-6">
              <Button buttonText="Explore" styles="px-4 py-2 text-sm" />
            </Link>
          </div>
        ) : filteredFavorites.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center py-12
              text-center"
          >
            <p>No favorites found for this search.</p>
            <button
              className="text-fg-primary mt-2 cursor-pointer text-sm underline"
              onClick={() => setSearchText("")}
            >
              Clear search
            </button>
          </div>
        ) : (
          <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
            {filteredFavorites.map((merchant) => (
              <FavoriteMerchantCard
                key={merchant.location_id}
                merchant={merchant}
                onRemove={() =>
                  handleRemoveFavorite(
                    merchant.merchant_id,
                    merchant.location_id
                  )
                }
                isRemoving={removingId === merchant.location_id}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function FavoriteMerchantCard({ merchant, onRemove, isRemoving }) {
  const merchantUrl = `/m/${merchant.merchant_url_name}`;

  return (
    <div
      className="border-border bg-bg-raised shadow-card
        hover:border-border-strong relative flex w-full flex-col justify-between
        gap-4 rounded-xl border p-2"
    >
      <div className="flex flex-col gap-3">
        <div
          className="relative flex h-36 w-full shrink-0 overflow-hidden
            rounded-lg"
        >
          {merchant.main_image_url ? (
            <img
              className="size-full object-cover"
              src={merchant.main_image_url}
              alt={merchant.merchant_name}
            />
          ) : (
            <div
              className="bg-hover text-fg-muted flex size-full items-center
                justify-center text-2xl font-semibold"
            >
              {merchant.merchant_name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <button
            className="group bg-bg-overlay border-border shadow-overlay absolute
              top-2 right-2 h-fit cursor-pointer rounded-full border p-1.5
              transition-transform duration-200 hover:scale-105
              disabled:pointer-events-none disabled:opacity-50"
            onClick={onRemove}
            disabled={isRemoving}
          >
            <Icon
              icon={FavouriteIcon}
              styles="size-5 text-danger fill-danger group-hover:scale-105"
            />
          </button>
        </div>
        <div className="flex flex-col items-start gap-1.5 px-2">
          <div className="flex w-full items-center justify-between">
            <p className="font-semibold">{merchant.merchant_name}</p>
            {merchant.review_count > 0 && (
              <RatingSummary average={merchant.average_rating} styles="text-sm">
                <span className="text-fg-muted">({merchant.review_count})</span>
              </RatingSummary>
            )}
          </div>
          {merchant.formatted_location && (
            <div
              className="text-fg-muted flex flex-row items-center gap-1 text-sm"
            >
              <Icon icon={Location01Icon} styles="size-4 shrink-0" />
              <span className="line-clamp-1">
                {merchant.formatted_location}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="px-2 pb-1">
        <Link to={merchantUrl}>
          <Button buttonText="Reserve" styles="py-2 text-sm w-full" />
        </Link>
      </div>
    </div>
  );
}
