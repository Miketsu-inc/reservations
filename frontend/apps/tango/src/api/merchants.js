import { api, reviewFiltersToSearchParams } from "@reservations/lib";
import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
} from "@tanstack/react-query";

// "no-pref" means any team member, which the api expects as no employee id
function employeeParam(employeeId) {
  return employeeId && employeeId !== "no-pref"
    ? { employee_id: employeeId }
    : {};
}

// The public pages and the booking flow, keyed by the merchant's url name.
export const merchantQueries = {
  all: (merchantName) => ["merchant", merchantName],

  info: (merchantName) =>
    queryOptions({
      queryKey: [...merchantQueries.all(merchantName), "info"],
      queryFn: () => api.get(`/public/merchants/${merchantName}`),
    }),

  // the services a team member does, or all of them without one
  services: (merchantName, employeeId) =>
    queryOptions({
      queryKey: [...merchantQueries.all(merchantName), "services", employeeId],
      queryFn: () =>
        api.get(`/public/merchants/${merchantName}/services`, {
          params: employeeId ? { employeeId } : {},
        }),
    }),

  activeTeam: (merchantName, locationId) =>
    queryOptions({
      queryKey: [...merchantQueries.all(merchantName), "team", locationId],
      queryFn: () =>
        api.get(
          `/public/merchants/${merchantName}/locations/${locationId}/team`
        ),
    }),

  // team members who can do the service, with their price and duration for it
  serviceTeam: (merchantName, locationId, serviceId) =>
    queryOptions({
      queryKey: [
        ...merchantQueries.all(merchantName),
        "service-team",
        locationId,
        serviceId,
      ],
      queryFn: () =>
        api.get(
          `/public/merchants/${merchantName}/locations/${locationId}/services/${serviceId}/team`
        ),
    }),

  bookingSummary: (merchantName, locationId, serviceId, employeeId) =>
    queryOptions({
      queryKey: [
        ...merchantQueries.all(merchantName),
        "booking-summary",
        locationId,
        serviceId,
        employeeId,
      ],
      queryFn: () =>
        api.get(
          `/public/merchants/${merchantName}/locations/${locationId}/summary`,
          {
            params: {
              ...(serviceId && { serviceId }),
              ...(employeeId && employeeId !== "no-pref" && { employeeId }),
            },
          }
        ),
      enabled: Boolean(merchantName && locationId),
    }),

  // everything under availability changes when someone books
  availability: (merchantName, locationId, serviceId) => [
    ...merchantQueries.all(merchantName),
    "availability",
    locationId,
    serviceId,
  ],

  nextAvailable: (merchantName, locationId, serviceId) =>
    queryOptions({
      queryKey: [
        ...merchantQueries.availability(merchantName, locationId, serviceId),
        "next",
      ],
      queryFn: () =>
        api.get(
          `/public/merchants/${merchantName}/locations/${locationId}/services/${serviceId}/availability/next`
        ),
    }),

  availableDays: (merchantName, locationId, serviceId, employeeId) =>
    queryOptions({
      queryKey: [
        ...merchantQueries.availability(merchantName, locationId, serviceId),
        "days",
        employeeId,
      ],
      queryFn: () =>
        api.get(
          `/public/merchants/${merchantName}/locations/${locationId}/services/${serviceId}/availability/available-days`,
          { params: employeeParam(employeeId) }
        ),
    }),

  dayTimes: (merchantName, locationId, serviceId, employeeId, date) =>
    queryOptions({
      queryKey: [
        ...merchantQueries.availability(merchantName, locationId, serviceId),
        "times",
        employeeId,
        date,
      ],
      queryFn: () =>
        api.get(
          `/public/merchants/${merchantName}/locations/${locationId}/services/${serviceId}/availability`,
          { params: { date, ...employeeParam(employeeId) } }
        ),
      enabled: Boolean(date),
    }),

  groupSessions: (merchantName, locationId, serviceId, employeeId) =>
    queryOptions({
      queryKey: [
        ...merchantQueries.availability(merchantName, locationId, serviceId),
        "group",
        employeeId,
      ],
      queryFn: () =>
        api.get(
          `/public/merchants/${merchantName}/locations/${locationId}/services/${serviceId}/availability/group`,
          { params: employeeParam(employeeId) }
        ),
      enabled: Boolean(merchantName && locationId && serviceId),
    }),

  // everything under reviews changes when the user writes or edits one
  reviews: (merchantName, locationId) => [
    ...merchantQueries.all(merchantName),
    "reviews",
    locationId,
  ],

  reviewStats: (merchantName, locationId) =>
    queryOptions({
      queryKey: [...merchantQueries.reviews(merchantName, locationId), "stats"],
      queryFn: () =>
        api.get(
          `/public/merchants/${merchantName}/locations/${locationId}/reviews/stats`
        ),
    }),

  // a fixed number of reviews, for the preview on the merchant page
  reviewsPreview: (merchantName, locationId, filters) =>
    queryOptions({
      queryKey: [
        ...merchantQueries.reviews(merchantName, locationId),
        "preview",
        filters,
      ],
      queryFn: () =>
        api.get(
          `/public/merchants/${merchantName}/locations/${locationId}/reviews`,
          { params: reviewFiltersToSearchParams(filters) }
        ),
    }),

  reviewsList: (merchantName, locationId, filters) =>
    infiniteQueryOptions({
      queryKey: [
        ...merchantQueries.reviews(merchantName, locationId),
        "list",
        filters,
      ],
      queryFn: ({ pageParam }) =>
        api.get(
          `/public/merchants/${merchantName}/locations/${locationId}/reviews`,
          {
            params: reviewFiltersToSearchParams({
              ...filters,
              cursor: pageParam,
            }),
          }
        ),
      initialPageParam: "",
      getNextPageParam: (lastPage) =>
        lastPage.has_next_page ? lastPage.next_cursor : undefined,
      placeholderData: keepPreviousData,
    }),
};
