import { api, reviewFiltersToSearchParams } from "@reservations/lib";
import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
} from "@tanstack/react-query";

// "no-pref" means any team member, which the api expects as no employee id
function hasEmployee(employeeId) {
  return Boolean(employeeId) && employeeId !== "no-pref";
}

function employeeParam(employeeId) {
  return hasEmployee(employeeId) ? { employee_id: employeeId } : {};
}

// Route params are strings and search params numbers, so the keys turn ids
// into numbers. Any team member is null, whether it's "no-pref" or not set.
function idKey(id) {
  return id == null ? null : Number(id);
}

function employeeKey(employeeId) {
  return hasEmployee(employeeId) ? Number(employeeId) : null;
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
      queryKey: [
        ...merchantQueries.all(merchantName),
        "services",
        employeeKey(employeeId),
      ],
      queryFn: () =>
        api.get(`/public/merchants/${merchantName}/services`, {
          params: hasEmployee(employeeId) ? { employeeId } : {},
        }),
    }),

  activeTeam: (merchantName, locationId) =>
    queryOptions({
      queryKey: [
        ...merchantQueries.all(merchantName),
        "active-team",
        idKey(locationId),
      ],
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
        idKey(locationId),
        idKey(serviceId),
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
        idKey(locationId),
        idKey(serviceId),
        employeeKey(employeeId),
      ],
      queryFn: () =>
        api.get(
          `/public/merchants/${merchantName}/locations/${locationId}/summary`,
          {
            params: {
              ...(serviceId && { serviceId }),
              ...(hasEmployee(employeeId) && { employeeId }),
            },
          }
        ),
      enabled: Boolean(merchantName && locationId),
    }),

  // everything under availability changes when someone books
  availability: (merchantName, locationId, serviceId) => [
    ...merchantQueries.all(merchantName),
    "availability",
    idKey(locationId),
    idKey(serviceId),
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
        employeeKey(employeeId),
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
        employeeKey(employeeId),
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
        employeeKey(employeeId),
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
    idKey(locationId),
  ],

  reviewStats: (merchantName, locationId) =>
    queryOptions({
      queryKey: [...merchantQueries.reviews(merchantName, locationId), "stats"],
      queryFn: () =>
        api.get(
          `/public/merchants/${merchantName}/locations/${locationId}/reviews/stats`
        ),
    }),

  // A fixed number of reviews, for the preview on the merchant page. Both
  // review queries are keyed by the params they send, the cursor aside.
  reviewsPreview: (merchantName, locationId, filters) =>
    queryOptions({
      queryKey: [
        ...merchantQueries.reviews(merchantName, locationId),
        "preview",
        reviewFiltersToSearchParams(filters).toString(),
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
        reviewFiltersToSearchParams(filters).toString(),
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
