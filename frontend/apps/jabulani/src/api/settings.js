import { calendarQueries } from "@reservations/jabulani/api/calendar";
import { customerQueries } from "@reservations/jabulani/api/customers";
import { invalidateDashboard } from "@reservations/jabulani/api/dashboard";
import { serviceQueries } from "@reservations/jabulani/api/services";
import { api, authQueries, uploadImage } from "@reservations/lib";
import { mutationOptions, queryOptions } from "@tanstack/react-query";

export const settingsQueries = {
  all: (merchantId) => [merchantId, "settings"],

  merchantProfile: (merchantId) =>
    queryOptions({
      queryKey: [...settingsQueries.all(merchantId), "merchant-profile"],
      queryFn: () =>
        api.get(`/merchants/${merchantId}/settings/merchant-profile`),
    }),

  currencyChangePreview: (merchantId, currencyCode) =>
    queryOptions({
      queryKey: [
        ...settingsQueries.all(merchantId),
        "currency-change-preview",
        currencyCode,
      ],
      queryFn: () =>
        api.get(`/merchants/${merchantId}/settings/currency-change-preview`, {
          params: { currency: currencyCode },
        }),
      // confirmed by the user, so never shown from the cache
      gcTime: 0,
    }),

  scheduling: (merchantId) =>
    queryOptions({
      queryKey: [...settingsQueries.all(merchantId), "scheduling"],
      queryFn: () => api.get(`/merchants/${merchantId}/settings/scheduling`),
    }),

  businessHours: (merchantId) =>
    queryOptions({
      queryKey: [...settingsQueries.all(merchantId), "business-hours"],
      queryFn: () =>
        api.get(`/merchants/${merchantId}/settings/business-hours`),
    }),

  normalizedBusinessHours: (merchantId) =>
    queryOptions({
      queryKey: [
        ...settingsQueries.all(merchantId),
        "business-hours",
        "normalized",
      ],
      queryFn: () =>
        api.get(`/merchants/${merchantId}/settings/business-hours/normalized`),
    }),

  preferences: (merchantId, employeeId) =>
    queryOptions({
      queryKey: [...settingsQueries.all(merchantId), "preferences", employeeId],
      queryFn: () =>
        api.get(`/merchants/${merchantId}/team/${employeeId}/preferences`),
    }),

  locations: (merchantId) =>
    queryOptions({
      queryKey: [...settingsQueries.all(merchantId), "locations"],
      queryFn: () => api.get(`/merchants/${merchantId}/locations`),
    }),

  locationImages: (merchantId, locationId) =>
    queryOptions({
      queryKey: [
        ...settingsQueries.all(merchantId),
        "location-images",
        locationId,
      ],
      queryFn: () =>
        api.get(`/merchants/${merchantId}/locations/${locationId}/images`),
    }),

  blockedTimeTypes: (merchantId) =>
    queryOptions({
      queryKey: [...settingsQueries.all(merchantId), "blocked-time-types"],
      queryFn: () => api.get(`/merchants/${merchantId}/blocked-time-types`),
    }),
};

const STILL_PROCESSING_REFRESH_MS = 30 * 1000;

function invalidateLocationImages(client, merchantId, locationId) {
  void client.invalidateQueries({
    queryKey: settingsQueries.locationImages(merchantId, locationId).queryKey,
  });
}

function invalidateMerchantProfile(client, merchantId) {
  void client.invalidateQueries({
    queryKey: settingsQueries.merchantProfile(merchantId).queryKey,
  });
}

function invalidateBlockedTimeTypes(client, merchantId) {
  void client.invalidateQueries({
    queryKey: settingsQueries.blockedTimeTypes(merchantId).queryKey,
  });
}

function invalidateCalendarEvents(client, merchantId) {
  void client.invalidateQueries({
    queryKey: [...calendarQueries.all(merchantId), "events"],
  });
  invalidateDashboard(client, merchantId);
}

// The settings endpoints return no data, so the saved values are put in the
// cache instead of refetching them.
export const settingsMutations = {
  updateMerchantProfile: (merchantId) =>
    mutationOptions({
      mutationFn: (profile) =>
        api.patch(
          `/merchants/${merchantId}/settings/merchant-profile`,
          profile
        ),
      onSuccess: (_data, profile, _result, { client }) => {
        const { queryKey } = settingsQueries.merchantProfile(merchantId);
        const currencyChanged =
          client.getQueryData(queryKey)?.currency_code !==
          profile.currency_code;
        client.setQueryData(queryKey, profile);

        if (currencyChanged) {
          void client.invalidateQueries({
            queryKey: serviceQueries.all(merchantId),
          });
          void client.invalidateQueries({
            queryKey: customerQueries.all(merchantId),
            predicate: ({ queryKey }) => queryKey.at(-1) === "stats",
          });
          invalidateDashboard(client, merchantId);
          // awaited, the routes build the auth context from the cached "me"
          return client.invalidateQueries({
            queryKey: authQueries.me().queryKey,
          });
        }
      },
    }),

  updateScheduling: (merchantId) =>
    mutationOptions({
      mutationFn: (settings) =>
        api.patch(`/merchants/${merchantId}/settings/scheduling`, settings),
      onSuccess: (_data, settings, _result, { client }) =>
        client.setQueryData(
          settingsQueries.scheduling(merchantId).queryKey,
          settings
        ),
    }),

  updateBusinessHours: (merchantId) =>
    mutationOptions({
      mutationFn: (businessHours) =>
        api.patch(`/merchants/${merchantId}/settings/business-hours`, {
          business_hours: businessHours,
        }),
      onSuccess: (_data, businessHours, _result, { client }) => {
        client.setQueryData(
          settingsQueries.businessHours(merchantId).queryKey,
          businessHours
        );
        void client.invalidateQueries({
          queryKey:
            settingsQueries.normalizedBusinessHours(merchantId).queryKey,
        });
        invalidateDashboard(client, merchantId);
      },
    }),

  updatePreferences: (merchantId, employeeId) =>
    mutationOptions({
      mutationFn: (preferences) =>
        api.patch(
          `/merchants/${merchantId}/team/${employeeId}/preferences`,
          preferences
        ),
      onSuccess: (_data, preferences, _result, { client }) =>
        client.setQueryData(
          settingsQueries.preferences(merchantId, employeeId).queryKey,
          preferences
        ),
    }),

  createLocation: (merchantId) =>
    mutationOptions({
      mutationFn: (location) =>
        api.post(`/merchants/${merchantId}/locations`, location),
      onSuccess: (_data, _location, _result, { client }) =>
        void client.invalidateQueries({
          queryKey: settingsQueries.locations(merchantId).queryKey,
        }),
    }),

  updateLocation: (merchantId) =>
    mutationOptions({
      mutationFn: (location) =>
        api.patch(
          `/merchants/${merchantId}/locations/${location.id}`,
          location
        ),
      onSuccess: (_data, location, _result, { client }) =>
        client.setQueryData(
          settingsQueries.locations(merchantId).queryKey,
          (locations) =>
            locations?.map((current) =>
              current.id === location.id ? location : current
            )
        ),
    }),

  uploadLogo: (merchantId) =>
    mutationOptions({
      mutationFn: ({ file, crop }) =>
        uploadImage(`/merchants/${merchantId}/logo`, file, crop),
      onSuccess: (_image, _variables, _result, { client }) =>
        invalidateMerchantProfile(client, merchantId),
    }),

  removeLogo: (merchantId) =>
    mutationOptions({
      mutationFn: () => api.delete(`/merchants/${merchantId}/logo`),
      onSuccess: (_data, _variables, _result, { client }) =>
        invalidateMerchantProfile(client, merchantId),
    }),

  // awaited, so the gallery keeps the placeholder until the photo is listed
  uploadLocationImage: (merchantId) =>
    mutationOptions({
      mutationFn: ({ locationId, file }) =>
        uploadImage(
          `/merchants/${merchantId}/locations/${locationId}/images`,
          file
        ),
      onSuccess: (image, { locationId }, _result, { client }) => {
        if (!image) {
          setTimeout(
            () => invalidateLocationImages(client, merchantId, locationId),
            STILL_PROCESSING_REFRESH_MS
          );
        }
        return client.invalidateQueries({
          queryKey: settingsQueries.locationImages(merchantId, locationId)
            .queryKey,
        });
      },
    }),

  deleteLocationImage: (merchantId) =>
    mutationOptions({
      mutationFn: ({ locationId, imageId }) =>
        api.delete(
          `/merchants/${merchantId}/locations/${locationId}/images/${imageId}`
        ),
      onSuccess: (_data, { locationId }, _result, { client }) =>
        invalidateLocationImages(client, merchantId, locationId),
    }),

  reorderLocationImages: (merchantId) =>
    mutationOptions({
      mutationFn: ({ locationId, images }) =>
        api.put(
          `/merchants/${merchantId}/locations/${locationId}/images/order`,
          {
            image_ids: images.map((image) => image.image_id),
          }
        ),
      onMutate: ({ locationId, images }, { client }) =>
        client.setQueryData(
          settingsQueries.locationImages(merchantId, locationId).queryKey,
          (current) => ({ ...current, images })
        ),
      onError: (_error, { locationId }, _result, { client }) =>
        invalidateLocationImages(client, merchantId, locationId),
    }),

  updateLocationImageAltText: (merchantId) =>
    mutationOptions({
      mutationFn: ({ locationId, imageId, altText }) =>
        api.patch(
          `/merchants/${merchantId}/locations/${locationId}/images/${imageId}`,
          { alt_text: altText }
        ),
      onSuccess: (
        _data,
        { locationId, imageId, altText },
        _result,
        { client }
      ) =>
        client.setQueryData(
          settingsQueries.locationImages(merchantId, locationId).queryKey,
          (current) => ({
            ...current,
            images: current.images.map((image) =>
              image.image_id === imageId
                ? { ...image, alt_text: altText }
                : image
            ),
          })
        ),
    }),

  saveBlockedTimeType: (merchantId) =>
    mutationOptions({
      mutationFn: ({ id, ...blockedTimeType }) =>
        id == null
          ? api.post(
              `/merchants/${merchantId}/blocked-time-types`,
              blockedTimeType
            )
          : api.put(`/merchants/${merchantId}/blocked-time-types/${id}`, {
              id,
              ...blockedTimeType,
            }),
      onSuccess: (_data, { id }, _result, { client }) => {
        invalidateBlockedTimeTypes(client, merchantId);
        if (id != null) invalidateCalendarEvents(client, merchantId);
      },
    }),

  deleteBlockedTimeType: (merchantId) =>
    mutationOptions({
      mutationFn: (blockedTimeTypeId) =>
        api.delete(
          `/merchants/${merchantId}/blocked-time-types/${blockedTimeTypeId}`
        ),
      onSuccess: (_data, _blockedTimeTypeId, _result, { client }) => {
        invalidateBlockedTimeTypes(client, merchantId);
        invalidateCalendarEvents(client, merchantId);
      },
    }),

  // awaited, the routes build the auth context from the cached "me"
  rename: (merchantId) =>
    mutationOptions({
      mutationFn: (name) =>
        api.patch(`/merchants/${merchantId}/name`, { name }),
      onSuccess: (_data, _name, _result, { client }) =>
        client.invalidateQueries({ queryKey: authQueries.me().queryKey }),
    }),

  // awaited, so the redirect sees the merchant gone
  delete: (merchantId) =>
    mutationOptions({
      mutationFn: () => api.delete(`/merchants/${merchantId}`),
      onSuccess: (_data, _variables, _result, { client }) =>
        client.invalidateQueries({ queryKey: authQueries.me().queryKey }),
    }),
};
