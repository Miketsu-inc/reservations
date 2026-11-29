import {
  Button,
  Form,
  Input,
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogTrigger,
  ServerError,
} from "@reservations/components";
import { invalidateLocalStorageAuth } from "@reservations/lib";
import { useCallback, useEffect, useRef, useState } from "react";

const SERVER_ERRORS = {
  merchant_url_not_unique: {
    field: "name",
    message: "This name is already taken",
  },
};

export default function MerchantNameModal({ trigger, onSubmit }) {
  const [newName, setNewName] = useState("");
  const [merchantUrl, setMerchantUrl] = useState({ valid: false, url: "" });
  const [urlCheckError, setUrlCheckError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const keyUpTimer = useRef(null);
  const requestId = useRef(0);
  const dialogActionsRef = useRef(null);

  useEffect(() => {
    return () => clearTimeout(keyUpTimer.current);
  }, []);

  const checkMerchantUrl = useCallback(async (name) => {
    const currentRequestId = ++requestId.current;
    if (name !== "") {
      try {
        const response = await fetch("/api/v1/merchants/check-url", {
          method: "POST",
          headers: {
            Accept: "application/json",
            "content-type": "application/json",
          },
          body: JSON.stringify({ merchant_name: name }),
        });

        const result = await response.json();
        if (currentRequestId !== requestId.current) return;

        if (response.ok) {
          setMerchantUrl({ valid: true, url: result.data.merchant_url });
        } else {
          invalidateLocalStorageAuth(response.status);
          setMerchantUrl({ valid: false, url: result.error.meta.merchant_url });
        }
      } catch (err) {
        if (currentRequestId === requestId.current) {
          setUrlCheckError(err.message);
        }
      }
    } else {
      setMerchantUrl({ valid: false, url: "" });
    }
  }, []);

  function handleInputData(data) {
    setNewName(data.value);
    setUrlCheckError("");

    if (keyUpTimer.current) {
      clearTimeout(keyUpTimer.current);
    }

    keyUpTimer.current = setTimeout(() => checkMerchantUrl(data.value), 600);
  }

  async function handleSubmit({ name }) {
    if (!merchantUrl.valid) return;

    setIsSubmitting(true);
    try {
      await onSubmit(name);
    } finally {
      setIsSubmitting(false);
    }

    dialogActionsRef.current?.close();
  }

  function resetForm() {
    clearTimeout(keyUpTimer.current);
    requestId.current += 1;
    setNewName("");
    setMerchantUrl({ valid: false, url: "" });
    setUrlCheckError("");
  }

  return (
    <ResponsiveDialog
      actionsRef={dialogActionsRef}
      onOpenChange={(open) => {
        if (!open) resetForm();
      }}
    >
      <ResponsiveDialogTrigger asChild>{trigger}</ResponsiveDialogTrigger>
      <ResponsiveDialogContent styles="lg:max-w-xl">
        <div className="m-4 flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Change Merchant Name</h2>
          <p className="text-fg-muted">
            Changing your merchant name will also change your booking page URL.
            Any customers with the old URL will no longer be able to access it.
          </p>
          <Form
            className="flex flex-col gap-4"
            serverErrors={SERVER_ERRORS}
            onSubmit={handleSubmit}
          >
            <ServerError styles="mt-4 mb-2" error={urlCheckError} />

            <Input
              type="text"
              labelText="New Merchant Name"
              name="name"
              value={newName}
              inputData={handleInputData}
              placeholder="My Company Ltd."
            />

            <p className={`${merchantUrl.url ? "" : "invisible"} text-sm`}>
              <span
                className={`${merchantUrl.valid ? "text-fg" : "text-fg-danger"}`}
              >
                {merchantUrl.valid
                  ? `Your URL will be: https://miketsu.com/m/${merchantUrl.url}`
                  : `The name '${merchantUrl.url}' is already taken.`}
              </span>
            </p>

            <div className="mt-1 flex justify-end gap-3">
              <ResponsiveDialogClose asChild>
                <Button
                  variant="secondary"
                  styles="p-2 hidden lg:block"
                  buttonText="Cancel"
                  type="button"
                />
              </ResponsiveDialogClose>
              <Button
                variant="primary"
                type="submit"
                buttonText="Change Name"
                styles="p-2 w-full lg:w-auto"
                disabled={!merchantUrl.valid || isSubmitting}
                isLoading={isSubmitting}
              />
            </div>
          </Form>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
