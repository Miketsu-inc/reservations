import { Button, Form, Input, ServerError } from "@reservations/components";
import {
  invalidateLocalStorageAuth,
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
} from "@reservations/lib";
import { useCallback, useEffect, useRef, useState } from "react";

const SERVER_ERRORS = {
  merchant_url_not_unique: {
    field: "name",
    message: "This name is already taken",
  },
  invalid_merchant_url: {
    field: "name",
    message: "The URL must be between 4 and 50 characters",
  },
};

const defaultMerchantUrl = {
  valid: false,
  url: "",
};

export default function MerchantInfoForm({ isCompleted }) {
  const [isLoading, setIsLoading] = useState(false);
  const [urlCheckError, setUrlCheckError] = useState("");
  const [merchantUrl, setMerchantUrl] = useState(defaultMerchantUrl);

  const keyUpTimer = useRef(null);
  const requestId = useRef(0);

  useEffect(() => {
    return () => clearTimeout(keyUpTimer.current);
  }, []);

  async function handleSubmit({ name, contact_email }) {
    setIsLoading(true);
    try {
      const response = await fetch("/api/v1/auth/merchants", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          name,
          contact_email,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        invalidateLocalStorageAuth(response.status);
        throw result.error;
      }

      isCompleted(true, result.data.merchant_id);
    } finally {
      setIsLoading(false);
    }
  }

  const checkMerchantUrl = useCallback(async (merchantName) => {
    const currentRequestId = ++requestId.current;
    if (merchantName !== "") {
      try {
        const response = await fetch("/api/v1/merchants/check-url", {
          method: "POST",
          headers: {
            Accept: "application/json",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            merchant_name: merchantName,
          }),
        });

        const result = await response.json();
        if (currentRequestId !== requestId.current) return;

        if (response.ok) {
          setMerchantUrl({
            valid: true,
            url: result.data.merchant_url,
          });
        } else {
          invalidateLocalStorageAuth(response.status);
          const takenUrl = result.error?.meta?.merchant_url;
          setMerchantUrl({
            valid: false,
            url: takenUrl ?? "",
            errorCode: result.error?.code,
          });
          if (!takenUrl) setUrlCheckError(result.error?.message ?? "");
        }
      } catch (err) {
        if (currentRequestId === requestId.current) {
          setUrlCheckError(err.message);
        }
      }
    } else {
      setMerchantUrl({
        valid: false,
        url: "",
      });
    }
  }, []);

  function handleNameChange({ value }) {
    setUrlCheckError("");

    if (keyUpTimer.current) {
      clearTimeout(keyUpTimer.current);
    }

    keyUpTimer.current = setTimeout(() => checkMerchantUrl(value), 600);
  }
  return (
    <>
      <div
        className="bg-bg-raised flex h-fit w-full max-w-md flex-col gap-4
          rounded-lg px-4 py-6 shadow-lg"
      >
        <h1 className="mb-2 text-3xl font-bold">
          Start signing up your company
        </h1>
        <p className="mb-6">Something about the data the user gives or idk</p>
        <Form
          serverErrors={SERVER_ERRORS}
          className="flex flex-col gap-4"
          onSubmit={handleSubmit}
        >
          <ServerError styles="mt-4 mb-2" error={urlCheckError} />
          <Input
            type="text"
            placeholder="Global Serve kft"
            name="name"
            labelText="Company Name"
            maxLength={MAX_NAME_LENGTH}
            inputData={handleNameChange}
          />
          <p className={`${merchantUrl.url ? "" : "invisible"} text-sm`}>
            <span
              className={`${merchantUrl.valid ? "text-fg" : "text-fg-danger"}`}
            >
              {merchantUrl.valid
                ? `Your URL will be: https://miketsu.com/m/${merchantUrl.url}`
                : merchantUrl.errorCode === "invalid_merchant_url"
                  ? `The URL '${merchantUrl.url}' must be between 4 and 50 characters.`
                  : `The name '${merchantUrl.url}' is already taken.`}
            </span>
          </p>
          <Input
            type="email"
            placeholder="mycompany@gmail.com"
            name="contact_email"
            autoComplete="email"
            labelText="Contact Email"
            maxLength={MAX_EMAIL_LENGTH}
          />
          <Button
            variant="primary"
            styles="py-2 mt-8 w-full"
            type="submit"
            buttonText="Continue"
            isLoading={isLoading}
          />
        </Form>
      </div>
    </>
  );
}
