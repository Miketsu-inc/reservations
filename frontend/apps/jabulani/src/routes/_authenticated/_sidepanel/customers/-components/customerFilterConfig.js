export const CUSTOMER_FILTERS = [
  {
    key: "blacklist",
    label: "Blacklist",
    isManagerOnly: true,
    valueOf: (customer) =>
      customer.is_blacklisted ? "blacklisted" : "not_blacklisted",
    options: [
      { value: "not_blacklisted", label: "Not blacklisted" },
      { value: "blacklisted", label: "Blacklisted" },
    ],
    defaultValues: ["not_blacklisted"],
  },
  {
    key: "account",
    label: "Account",
    valueOf: (customer) => (customer.is_dummy ? "manual" : "signed_up"),
    options: [
      { value: "signed_up", label: "Signed up" },
      { value: "manual", label: "Added manually" },
    ],
    defaultValues: ["signed_up", "manual"],
  },
];

export function toFilterSearch(filter, values) {
  const isDefault =
    values.length === filter.defaultValues.length &&
    values.every((value) => filter.defaultValues.includes(value));

  return isDefault ? undefined : values.join(",");
}

export function validateFilterSearch(search) {
  return Object.fromEntries(
    CUSTOMER_FILTERS.map((filter) => {
      const values = String(search[filter.key] ?? "")
        .split(",")
        .filter((value) =>
          filter.options.some((option) => option.value === value)
        );

      return [
        filter.key,
        values.length ? toFilterSearch(filter, values) : undefined,
      ];
    })
  );
}

export function selectedFilterValues(filter, search) {
  return search[filter.key]?.split(",") ?? filter.defaultValues;
}
