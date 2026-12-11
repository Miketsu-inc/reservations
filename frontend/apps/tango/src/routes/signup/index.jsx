import { ProgressBar, ServerError } from "@reservations/components";
import { getSafeRedirectUrl, useMultiStepForm } from "@reservations/lib";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { accountMutations } from "@reservations/tango/api/account";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import EmailForm from "./-components/EmailForm";
import NameForm from "./-components/NameForm";
import PasswordForm from "./-components/PasswordForm";
import PhoneNumberForm from "./-components/PhoneNumberForm";
import SubmissionCompleted from "./-components/SubmissionCompleted";

const defaultSignUpData = {
  first_name: "",
  last_name: "",
  email: "",
  phone_number: "",
  password: "",
};

export const Route = createFileRoute("/signup/")({
  component: SingUpPage,
});

function SingUpPage() {
  const router = useRouter();
  const search = Route.useSearch();
  const [signUpData, setSignUpData] = useState(defaultSignUpData);
  const signup = useMutation(accountMutations.signup());
  const isLoading = signup.isPending;
  const [isSubmitDone, setIsSubmitDone] = useState(false);
  const [serverError, setServerError] = useState("");
  const { step, stepIndex, nextStep, stepCount } = useMultiStepForm([
    <EmailForm
      key="emailForm"
      sendInputData={signUpDataHandler}
      isCompleted={isCompletedHandler}
    />,
    <PhoneNumberForm
      key="phoneNumberForm"
      sendInputData={signUpDataHandler}
      isCompleted={isCompletedHandler}
    />,
    <PasswordForm
      key="passwordForm"
      sendInputData={signUpDataHandler}
      isCompleted={isCompletedHandler}
    />,
    <NameForm
      key="nameForm"
      SubmitForm={handleSubmit}
      isCompleted={isCompletedHandler}
      isLoading={isLoading}
    />,
  ]);

  function handleSubmit(firstName, lastName) {
    signup.mutate(
      {
        first_name: firstName,
        last_name: lastName,
        email: signUpData.email,
        password: signUpData.password,
        phone_number: signUpData.phone_number,
      },
      {
        onSuccess: () => {
          setServerError();
          setIsSubmitDone(true);

          const redirectUrl = getSafeRedirectUrl(search.redirect);
          if (redirectUrl) {
            window.location.assign(redirectUrl);
          } else {
            router.navigate({ from: Route.fullPath, to: "/" });
          }
        },
        onError: (error) => setServerError(error.message),
      }
    );
  }

  function signUpDataHandler(data) {
    setSignUpData((prev) => {
      return { ...prev, ...data };
    });
  }

  function isCompletedHandler(isCompleted) {
    if (isCompleted) {
      nextStep();
    }
  }

  return (
    <div className="flex min-h-screen min-w-min items-center justify-center">
      <div
        className="sm:bg-bg-raised sm:border-border sm:shadow-card flex w-full
          max-w-md flex-col px-6 sm:rounded-2xl sm:border sm:p-8"
      >
        <ProgressBar
          currentStep={stepIndex}
          stepCount={stepCount}
          isSubmitDone={isSubmitDone}
        />
        <ServerError error={serverError} styles="mb-4" />
        {isSubmitDone ? (
          <SubmissionCompleted text="You signed up successfully" />
        ) : (
          step
        )}
      </div>
    </div>
  );
}
