import {
  CalendarAdd01Icon,
  CalendarBlock02Icon,
  PlusSignIcon,
} from "@hugeicons/core-free-icons";
import {
  Button,
  Icon,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@reservations/components";
import {
  BottomNavPlusButton,
  CreateAction,
} from "@reservations/jabulani/components";
import { useEffect, useState } from "react";

function CreateOptions({ onCreateBlockedTime, onCreateBooking }) {
  return (
    <div
      className="*:hover:bg-hover flex flex-col items-start text-sm *:w-full
        *:cursor-pointer *:rounded-lg *:p-2 *:outline-hidden"
    >
      <button onClick={onCreateBooking} className="flex items-center gap-2">
        <Icon icon={CalendarAdd01Icon} styles="size-5 text-fg-muted" />
        Booking
      </button>
      <button onClick={onCreateBlockedTime} className="flex items-center gap-2">
        <Icon icon={CalendarBlock02Icon} styles="size-5 text-fg-muted" />
        Blocked Time
      </button>
    </div>
  );
}

export default function CreateMenu({ onCreateBlockedTime, onCreateBooking }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <CreateAction>
      {(isFloating) => (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
          <PopoverTrigger asChild>
            {isFloating ? (
              <BottomNavPlusButton />
            ) : (
              <Button
                variant="primary"
                styles="shrink-0 py-2 pr-3 pl-2.5 text-sm"
                buttonText="Create"
              >
                <Icon icon={PlusSignIcon} styles="size-4 mr-1.5" />
              </Button>
            )}
          </PopoverTrigger>
          <PopoverContent
            align="end"
            side={isFloating ? "top" : undefined}
            sideOffset={isFloating ? 8 : undefined}
          >
            <CreateOptions
              onCreateBooking={() => {
                setIsOpen(false);
                onCreateBooking();
              }}
              onCreateBlockedTime={() => {
                setIsOpen(false);
                onCreateBlockedTime();
              }}
            />
          </PopoverContent>
        </Popover>
      )}
    </CreateAction>
  );
}

export function CalendarCreateMenu({
  selection,
  onClose,
  onCreateBlockedTime,
  onCreateBooking,
}) {
  useEffect(() => {
    const listenerOptions = { capture: true, passive: true, once: true };

    window.addEventListener("scroll", onClose, listenerOptions);
    return () => window.removeEventListener("scroll", onClose, true);
  }, [onClose]);

  return (
    <Popover
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <PopoverTrigger
        aria-hidden="true"
        className="pointer-events-none fixed size-px opacity-0"
        style={{ left: selection.x, top: selection.y }}
        tabIndex={-1}
      />
      <PopoverContent side="right" align="start">
        <CreateOptions
          onCreateBooking={onCreateBooking}
          onCreateBlockedTime={onCreateBlockedTime}
        />
      </PopoverContent>
    </Popover>
  );
}
