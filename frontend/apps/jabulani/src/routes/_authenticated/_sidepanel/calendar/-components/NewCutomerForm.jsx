import {
  Button,
  CloseButton,
  Form,
  Input,
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogTrigger,
} from "@reservations/components";
import {
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  useWindowSize,
} from "@reservations/lib";
import { useRef } from "react";

export default function NewCustomerOverlay({ onSave, trigger }) {
  const dialogActionsRef = useRef(null);

  function handleSave(customer) {
    onSave(customer);
    dialogActionsRef.current?.close();
  }

  return (
    <ResponsiveDialog actionsRef={dialogActionsRef}>
      <ResponsiveDialogTrigger asChild>{trigger}</ResponsiveDialogTrigger>
      <ResponsiveDialogContent>
        <NewCustomerForm onSave={handleSave} />
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

function NewCustomerForm({ onSave }) {
  const { isWindowSmall } = useWindowSize();

  function submitHandler(customer) {
    const newCustomer = {
      ...customer,
      customer_id:
        Date.now().toString(36) +
        "_" +
        Math.random().toString(36).substring(2, 9), // crypto.randomUUID() would be better, but works only on localhost or https
      isNewCustomer: true,
    };

    onSave(newCustomer);
  }

  return (
    <Form
      onSubmit={submitHandler}
      className="flex h-full w-full flex-col gap-5 p-4"
    >
      <div className="flex justify-between">
        <p className="text-lg font-medium">Create Customer</p>{" "}
        {!isWindowSmall && (
          <ResponsiveDialogClose asChild>
            <CloseButton />
          </ResponsiveDialogClose>
        )}
      </div>
      <div className="flex w-full flex-col gap-3">
        <Input
          name="first_name"
          type="text"
          labelText="First Name"
          placeholder="Travis"
          maxLength={MAX_NAME_LENGTH}
        />
        <Input
          name="last_name"
          type="text"
          labelText="Last Name"
          placeholder="Scott"
          maxLength={MAX_NAME_LENGTH}
        />
        <Input
          name="email"
          type="email"
          labelText="Email"
          placeholder="example@gmail.com"
          maxLength={MAX_EMAIL_LENGTH}
          required={false}
        />
        <Input
          name="phone_number"
          type="tel"
          labelText="Phone Number"
          placeholder="+36 20 678 2012"
          required={false}
        />
      </div>
      <Button
        styles="py-2 px-4 mt-2"
        variant="primary"
        type="submit"
        buttonText="Add Customer"
      />
    </Form>
  );
}
