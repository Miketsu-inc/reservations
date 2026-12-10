import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import {
  Button,
  Card,
  Form,
  Icon,
  Input,
  Loading,
  ServerError,
} from "@reservations/components";
import {
  MAX_EMAIL_LENGTH,
  MAX_NAME_LENGTH,
  authQueries,
  useWindowSize,
} from "@reservations/lib";
import { accountMutations } from "@reservations/tango/api/account";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

const SERVER_ERRORS = {
  email_not_unique: {
    field: "email",
    message: "This email is already used by another account",
  },
  phone_number_not_unique: {
    field: "phone_number",
    message: "This phone number is already used by another account",
  },
};

export const Route = createFileRoute(
  "/_authenticated/_navigation/profile/edit"
)({
  loader: async ({ context: { queryClient } }) => {
    await queryClient.query({ ...authQueries.me(), staleTime: "static" });
  },
  component: RouteComponent,
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});

function RouteComponent() {
  const { data: user, isLoading } = useQuery(authQueries.me());
  const navigate = Route.useNavigate();
  const updateUser = useMutation(accountMutations.update());
  const { isWindowSmall } = useWindowSize();

  async function submitHandler(values) {
    await updateUser.mutateAsync(values);

    navigate({
      from: Route.fullPath,
      to: "/profile",
    });
  }

  if (isLoading) {
    return <Loading />;
  }

  return (
    <div className="flex justify-center">
      <div className="flex w-full flex-col justify-center md:max-w-lg">
        <div className="flex flex-row items-center gap-4 pt-4 pb-8">
          {!isWindowSmall && (
            <Link from={Route.fullPath} to="..">
              <Icon icon={ArrowLeft01Icon} styles="size-7 text-fg" />
            </Link>
          )}
          <h1 className="text-xl font-semibold">Edit profile</h1>
        </div>
        <Card styles="p-8">
          <Form
            className="flex flex-col gap-4"
            onSubmit={submitHandler}
            serverErrors={SERVER_ERRORS}
          >
            <div className="flex flex-col gap-6 md:flex-row md:gap-4">
              <Input
                name="first_name"
                labelText="First name"
                autoComplete="given-name"
                maxLength={MAX_NAME_LENGTH}
                defaultValue={user.first_name}
              />
              <Input
                name="last_name"
                labelText="Last name"
                autoComplete="family-name"
                maxLength={MAX_NAME_LENGTH}
                defaultValue={user.last_name}
              />
            </div>
            <Input
              name="phone_number"
              type="tel"
              labelText="Phone number"
              placeholder="+36 20 678 2012"
              autoComplete="tel"
              value={user.phone_number}
            />
            <Input
              name="email"
              type="email"
              labelText="Email"
              autoComplete="email"
              maxLength={MAX_EMAIL_LENGTH}
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              defaultValue={user.email}
            />
            <Button type="submit" styles="w-full py-2 mt-2" buttonText="Save" />
          </Form>
        </Card>
      </div>
    </div>
  );
}
