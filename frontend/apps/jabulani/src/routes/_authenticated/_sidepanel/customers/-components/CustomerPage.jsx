import {
  Button,
  Card,
  Form,
  Input,
  Select,
  Textarea,
} from "@reservations/components";
import {
  FormOverlay,
  FormOverlayFooter,
} from "@reservations/jabulani/components";
import { MAX_EMAIL_LENGTH, MAX_NAME_LENGTH } from "@reservations/lib";
import { Block, useRouter } from "@tanstack/react-router";
import { useMemo, useState } from "react";

const customerFields = [
  "first_name",
  "last_name",
  "email",
  "phone_number",
  "note",
];

export default function CustomerPage({ customer, onSave }) {
  const originalData = useMemo(() => {
    const date = customer?.birthday ? new Date(customer.birthday) : null;

    return {
      id: customer?.id,
      first_name: customer?.first_name || "",
      last_name: customer?.last_name || "",
      email: customer?.email || "",
      phone_number: customer?.phone_number || "",
      birthday_day: date ? date.getUTCDate() : "",
      birthday_month: date ? date.getUTCMonth() + 1 : "",
      note: customer?.note || "",
    };
  }, [customer]);
  const router = useRouter();
  const [customerData, setCustomerData] = useState(originalData);
  const [lastSavedData, setLastSavedData] = useState(originalData);
  const hasUnsavedChanges =
    JSON.stringify(customerData) !== JSON.stringify(lastSavedData);

  function updateCustomerData(data) {
    setCustomerData((prev) => ({ ...prev, ...data }));
  }

  async function submitHandler() {
    const changes = {};

    if (customerData.id) {
      changes.id = customerData.id;
    }

    customerFields.forEach((field) => {
      changes[field] = customerData[field] === "" ? null : customerData[field];
    });

    const { birthday_day: day, birthday_month: month } = customerData;
    changes.birthday =
      day && month
        ? new Date(
            `2000-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T00:00:00Z`
          ).toISOString()
        : null;

    setLastSavedData(customerData);
    try {
      await onSave(changes);
    } catch (err) {
      setLastSavedData(lastSavedData);
      throw err;
    }
  }

  return (
    <Block
      shouldBlockFn={() => {
        if (!hasUnsavedChanges) {
          return false;
        }
        const canLeave = confirm(
          "You have unsaved changes, are you sure you want to leave?"
        );
        return !canLeave;
      }}
      enableBeforeUnload={hasUnsavedChanges}
    >
      <FormOverlay
        title={customer ? "Edit customer" : "New customer"}
        closeTo="/customers"
      >
        <Form
          onSubmit={submitHandler}
          className="flex w-full flex-col gap-4 max-lg:shrink-0 max-lg:grow
            max-lg:px-4 max-lg:pt-4 lg:mx-auto lg:w-2/3 2xl:w-1/2"
        >
          <Card styles="max-lg:hidden">
            <p className="text-xl font-semibold">
              {customer ? "Edit Your Customer" : "Add New Customer"}
            </p>
          </Card>
          <Card styles="flex flex-col gap-4 max-lg:contents">
            <div className="flex flex-col gap-4 md:flex-row">
              <Input
                id="FirstName"
                name="FirstName"
                type="text"
                labelText="First Name"
                placeholder="Travis"
                maxLength={MAX_NAME_LENGTH}
                value={customerData.first_name}
                inputData={(data) =>
                  updateCustomerData({ first_name: data.value })
                }
              />
              <Input
                id="LastName"
                name="LastName"
                type="text"
                labelText="Last Name"
                placeholder="Scott"
                maxLength={MAX_NAME_LENGTH}
                value={customerData.last_name}
                inputData={(data) =>
                  updateCustomerData({ last_name: data.value })
                }
              />
            </div>
            <Input
              id="Email"
              name="Email"
              type="email"
              labelText="Email"
              placeholder="example@gmail.com"
              maxLength={MAX_EMAIL_LENGTH}
              required={false}
              value={customerData.email}
              inputData={(data) => updateCustomerData({ email: data.value })}
              disabled={customer ? !customer.is_dummy : false}
            />
            <Input
              id="PhoneNumber"
              name="PhoneNumber"
              type="tel"
              labelText="Phone Number"
              placeholder="+36 20 678 2012"
              required={false}
              value={customerData.phone_number}
              inputData={(data) =>
                updateCustomerData({ phone_number: data.value })
              }
            />
            <Input
              id="Birthday"
              name="Birthday"
              type="number"
              min={1}
              max={31}
              labelText="Birthday"
              required={false}
              placeholder="e.g. 4"
              value={customerData.birthday_day}
              inputData={(data) =>
                updateCustomerData({ birthday_day: data.value })
              }
              childrenSide="left"
            >
              <Select
                styles="w-full rounded-r-none"
                value={customerData.birthday_month}
                options={[
                  { value: 1, label: "January" },
                  { value: 2, label: "February" },
                  { value: 3, label: "March" },
                  { value: 4, label: "April" },
                  { value: 5, label: "May" },
                  { value: 6, label: "June" },
                  { value: 7, label: "July" },
                  { value: 8, label: "August" },
                  { value: 9, label: "September" },
                  { value: 10, label: "October" },
                  { value: 11, label: "November" },
                  { value: 12, label: "December" },
                ]}
                onSelect={(option) =>
                  updateCustomerData({ birthday_month: option.value })
                }
                placeholder="Choose a month"
              />
            </Input>

            <Textarea
              styles="p-2 max-h-20 min-h-20 md:max-h-32 md:min-h-32"
              id="note"
              name="note"
              labelText="Note"
              required={false}
              maxLength={300}
              placeholder="About this cutomer..."
              value={customerData.note}
              inputData={(data) => updateCustomerData({ note: data.value })}
            />

            <FormOverlayFooter>
              <Button
                variant="secondary"
                styles="py-2 px-4 max-lg:hidden"
                buttonText="Cancel"
                type="button"
                onClick={() => router.history.back()}
              />
              <Button
                styles="py-2 px-4 max-lg:w-full"
                variant="primary"
                type="submit"
                buttonText={customer ? "Save" : "Create Customer"}
              />
            </FormOverlayFooter>
          </Card>
        </Form>
      </FormOverlay>
    </Block>
  );
}
