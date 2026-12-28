import { Button, Icon, ServerError } from "@reservations/components";

function ActionButton({
  icon,
  buttonText,
  onClick,
  disabled,
  isLoading,
  styles = "",
}) {
  return (
    <Button
      type="button"
      variant="primary"
      styles={`px-4 py-2 text-sm ${styles}`}
      buttonText={buttonText}
      onClick={onClick}
      disabled={disabled}
      isLoading={isLoading}
    >
      {icon && <Icon icon={icon} styles="mr-1.5 size-4" />}
    </Button>
  );
}

export default function SettingsAction({
  icon,
  buttonText,
  onClick,
  disabled,
  isLoading,
  error,
}) {
  return (
    <>
      <div className="hidden items-center gap-3 lg:flex">
        {error && <ServerError error={error.message} />}
        <ActionButton
          icon={icon}
          buttonText={buttonText}
          onClick={onClick}
          disabled={disabled}
          isLoading={isLoading}
        />
      </div>
      <div
        className="bg-bg-raised border-border fixed right-0 bottom-0 left-0 z-20
          border-t px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]
          lg:hidden"
      >
        {error && <ServerError error={error.message} styles="mb-2" />}
        <ActionButton
          icon={icon}
          buttonText={buttonText}
          onClick={onClick}
          disabled={disabled}
          isLoading={isLoading}
          styles="w-full"
        />
      </div>
    </>
  );
}
