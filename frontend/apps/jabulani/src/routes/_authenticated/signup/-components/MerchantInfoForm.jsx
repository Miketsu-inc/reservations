import { Button, Form, Input, ServerError } from "@reservations/components";
import {
  checkMerchantUrl as requestUrlCheck,
  merchantMutations,
} from "@reservations/jabulani/api/merchants";
import { MAX_EMAIL_LENGTH, MAX_NAME_LENGTH } from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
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
  const createMerchant = useMutation(merchantMutations.create());
  const [urlCheckError, setUrlCheckError] = useState("");
  const [merchantUrl, setMerchantUrl] = useState(defaultMerchantUrl);

  const keyUpTimer = useRef(null);
  const requestId = useRef(0);

  useEffect(() => {
    return () => clearTimeout(keyUpTimer.current);
  }, []);

  async function handleSubmit({ name, contact_email }) {
    const { merchant_id } = await createMerchant.mutateAsync({
      name,
      contactEmail: contact_email,
    });

    isCompleted(true, merchant_id);
  }

  const checkMerchantUrl = useCallback(async (merchantName) => {
    const currentRequestId = ++requestId.current;
    if (merchantName !== "") {
      try {
        const data = await requestUrlCheck(merchantName);
        if (currentRequestId !== requestId.current) return;

        setMerchantUrl({ valid: true, url: data.merchant_url });
      } catch (err) {
        if (currentRequestId !== requestId.current) return;

        const takenUrl = err.meta?.merchant_url;
        setMerchantUrl({
          valid: false,
          url: takenUrl ?? "",
          errorCode: err.code,
        });
        if (!takenUrl) setUrlCheckError(err.message);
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
            isLoading={createMerchant.isPending}
          />
        </Form>
      </div>
    </>
  );
}
