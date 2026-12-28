import { Button, Icon, ServerError } from "@reservations/components";
import { OverlayAction } from "@reservations/jabulani/components";

export default function SettingsAction({
  icon,
  buttonText,
  onClick,
  disabled,
  isLoading,
  error,
}) {
  return (
    <OverlayAction>
      {error && <ServerError error={error.message} />}
      <Button
        type="button"
        variant="primary"
        styles="px-4 py-2 text-sm"
        buttonText={buttonText}
        onClick={onClick}
        disabled={disabled}
        isLoading={isLoading}
      >
        {icon && <Icon icon={icon} styles="mr-1.5 size-4" />}
      </Button>
    </OverlayAction>
  );
}
