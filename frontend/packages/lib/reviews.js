// Shared by both apps. The ids are sorted, so the same selection gives the
// same params, which the query keys are made of.
export function reviewFiltersToSearchParams({
  stars,
  employeeIds,
  serviceIds,
  hasReply,
  sort,
  limit,
  cursor,
} = {}) {
  const params = new URLSearchParams();

  if (stars && stars !== "all") params.set("stars", String(stars));
  if (employeeIds?.length) params.set("employee_ids", sortedIds(employeeIds));
  if (serviceIds?.length) params.set("service_ids", sortedIds(serviceIds));
  if (hasReply && hasReply !== "all") {
    params.set("has_reply", String(hasReply === "replied"));
  }
  if (sort) params.set("sort", sort);
  if (limit) params.set("limit", String(limit));
  if (cursor) params.set("cursor", cursor);

  return params;
}

function sortedIds(ids) {
  return ids
    .slice()
    .sort((a, b) => a - b)
    .join(",");
}
