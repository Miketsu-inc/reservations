import {
  Logout05Icon,
  Moon02Icon,
  Sun03Icon,
} from "@hugeicons/core-free-icons";
import {
  Button,
  Card,
  DeleteModal,
  Icon,
  Switch,
} from "@reservations/components";
import { accountMutations } from "@reservations/tango/api/account";
import {
  authMutations,
  useTheme,
  useToast,
  useWindowSize,
} from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import ChangePasswordModal from "./-components/ChangePasswordModal";

export const Route = createFileRoute("/_authenticated/_navigation/settings")({
  component: RouteComponent,
});

function RouteComponent() {
  const navigate = Route.useNavigate();
  const { isWindowSmall } = useWindowSize();
  const { showToast } = useToast();
  const logout = useMutation(authMutations.logout());
  const deleteAccount = useMutation(accountMutations.delete());

  const { isDarkTheme, switchTheme } = useTheme();

  function logoutHandler(allDevices = false) {
    logout.mutate(
      { allDevices },
      {
        onSuccess: () => navigate({ from: Route.fullPath, to: "/" }),
        onError: (error) =>
          showToast({ message: error.message, variant: "error" }),
      }
    );
  }

  function deleteHandler() {
    deleteAccount.mutate(undefined, {
      onSuccess: () => navigate({ from: Route.fullPath, to: "/" }),
      onError: (error) =>
        showToast({ message: error.message, variant: "error" }),
    });
  }

  return (
    <div className="flex justify-center">
      <div className="flex w-full max-w-md flex-col justify-center pb-8">
        <div className="pt-4 pb-6">
          <h1 className="text-xl font-semibold">Settings</h1>
          <p className="text-fg-muted mt-1 text-sm">
            Manage your account, appearance, and active sessions.
          </p>
        </div>
        <div className="flex flex-col gap-4">
          <Card>
            <p className="font-semibold">Password</p>
            <p className="text-fg-muted mt-1 text-sm">
              Update the password used to sign in to your account.
            </p>
            <ChangePasswordModal
              trigger={
                <Button
                  styles="mt-4 px-3 py-2 text-sm"
                  variant="secondary"
                  buttonText="Update password"
                />
              }
            />
          </Card>
          {isWindowSmall && (
            <Card>
              <div
                className="flex w-full flex-row items-center justify-between
                  p-2"
              >
                <div className="flex flex-row items-center gap-3">
                  <Icon
                    icon={Moon02Icon}
                    altIcon={Sun03Icon}
                    showAlt={isDarkTheme}
                    styles="size-5 text-fg-muted"
                  />
                  <p className="text-sm">Use dark theme</p>
                </div>
                <Switch
                  size="large"
                  defaultValue={isDarkTheme}
                  onSwitch={switchTheme}
                />
              </div>
            </Card>
          )}
          <Card>
            <p className="font-semibold">Sign out</p>
            <p className="text-fg-muted mt-1 text-sm">
              End the session on this device.
            </p>
            <Button
              styles="mt-4 shrink-0 px-3 py-2 text-sm"
              variant="secondary"
              buttonText="Sign out"
              onClick={() => logoutHandler(false)}
            >
              <Icon icon={Logout05Icon} styles="mr-1.5 size-4 text-fg-muted" />
            </Button>
          </Card>
          <Card>
            <p className="font-semibold">Sign out everywhere</p>
            <p className="text-fg-muted mt-1 text-sm">
              End every active session, including this one.
            </p>
            <Button
              styles="mt-4 shrink-0 px-3 py-2 text-sm"
              variant="secondary"
              buttonText="Sign out everywhere"
              onClick={() => logoutHandler(true)}
            >
              <Icon icon={Logout05Icon} styles="mr-1.5 size-4 text-fg-muted" />
            </Button>
          </Card>
          <Card styles="border-border-danger">
            <p className="text-fg-danger font-semibold">Delete account</p>
            <p className="text-fg-muted mt-1 mb-4 text-sm">
              Permanently delete your personal account and its data.
            </p>
            <DeleteModal
              onDelete={deleteHandler}
              itemName="your user account"
              trigger={
                <Button
                  styles="px-3 py-2 text-sm"
                  variant="danger"
                  buttonText="Delete account"
                />
              }
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
