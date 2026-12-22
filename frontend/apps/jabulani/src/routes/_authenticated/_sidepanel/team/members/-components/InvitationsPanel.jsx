import {
  MailRemoveIcon,
  PlusSignIcon,
  RecoveryMailIcon,
} from "@hugeicons/core-free-icons";
import { Button, Drawer, DrawerContent, Icon } from "@reservations/components";
import { teamMutations } from "@reservations/jabulani/api/team";
import { SidePanel } from "@reservations/jabulani/components";
import { useAuth } from "@reservations/jabulani/lib";
import { formatRelativeDate, useToast, useWindowSize } from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import NewInvitationDialog from "../../-components/NewInvitationDialog";

const DAY = 24 * 60 * 60 * 1000;
const HISTORY_PREVIEW = 5;

const OUTCOMES = {
  accepted: { label: "Joined", dateField: "accepted_at" },
  declined: { label: "Declined", dateField: "declined_at" },
  revoked: { label: "Revoked", dateField: "revoked_at" },
  expired: { label: "Expired", dateField: "expires_at" },
};

function formatShortDate(dateValue) {
  const date = new Date(dateValue);
  const isThisYear = date.getFullYear() === new Date().getFullYear();

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    ...(isThisYear ? {} : { year: "numeric" }),
  }).format(date);
}

function outcomeDate(invitation) {
  return invitation[OUTCOMES[invitation.status].dateField];
}

function daysLeft(expiresAt) {
  return Math.ceil((new Date(expiresAt) - Date.now()) / DAY);
}

function initials(email) {
  const [first = "", second = ""] = email.split("@")[0].split(/[._-]/);
  return (first.charAt(0) + second.charAt(0)).toUpperCase();
}

export default function InvitationsPanel({ isOpen, onClose, invitations }) {
  const { isWindowSmall } = useWindowSize();
  const [showInviteDialog, setShowInviteDialog] = useState(false);

  const content = (
    <Invitations
      invitations={invitations}
      onInvite={() => setShowInviteDialog(true)}
      isDrawer={isWindowSmall}
    />
  );

  return (
    <>
      <NewInvitationDialog
        isOpen={showInviteDialog}
        onClose={() => setShowInviteDialog(false)}
      />
      {isWindowSmall ? (
        <Drawer
          open={isOpen}
          onOpenChange={(open) => {
            if (!open) onClose();
          }}
        >
          {/* the drawer itself stops scrolling so the invite button can stay
          pinned while the lists scroll */}
          <DrawerContent popUpStyles="overflow-y-hidden!">
            {content}
          </DrawerContent>
        </Drawer>
      ) : (
        <SidePanel isOpen={isOpen} onClose={onClose} styles="w-lg">
          <div className="h-full overflow-y-auto p-5">{content}</div>
        </SidePanel>
      )}
    </>
  );
}

function Invitations({ invitations, onInvite, isDrawer }) {
  const [showAllHistory, setShowAllHistory] = useState(false);
  const { showToast } = useToast();
  const { merchantId, can } = useAuth();
  const revokeInvitation = useMutation(
    teamMutations.revokeInvitation(merchantId)
  );
  const resendInvitation = useMutation(
    teamMutations.resendInvitation(merchantId)
  );

  const pending = invitations.filter(
    (invitation) => invitation.status === "pending"
  );
  const history = invitations
    .filter((invitation) => invitation.status !== "pending")
    .sort((a, b) => new Date(outcomeDate(b)) - new Date(outcomeDate(a)));
  const shownHistory = showAllHistory
    ? history
    : history.slice(0, HISTORY_PREVIEW);

  function revoke(invitation) {
    revokeInvitation.mutate(invitation.id, {
      onSuccess: () =>
        showToast({ message: "Invitation revoked", variant: "success" }),
      onError: (error) =>
        showToast({ message: error.message, variant: "error" }),
    });
  }

  function resend(invitation) {
    resendInvitation.mutate(invitation.id, {
      onSuccess: () =>
        showToast({ message: "Invitation resent", variant: "success" }),
      onError: (error) =>
        showToast({ message: error.message, variant: "error" }),
    });
  }

  return (
    <div
      className={`flex w-full flex-col ${
        isDrawer
          ? "max-h-[calc(80vh-3.75rem-env(safe-area-inset-bottom,0px))]"
          : ""
        }`}
    >
      <div
        className={`flex min-h-0 flex-col gap-6 ${
          isDrawer ? "overflow-y-auto overscroll-contain px-3 pb-4" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">Invitations</h2>
          {!isDrawer && (
            <Button
              variant="primary"
              styles="py-2 pr-3 pl-2.5 text-sm"
              buttonText="Invite"
              onClick={onInvite}
            >
              <Icon icon={PlusSignIcon} styles="size-4 mr-1.5" />
            </Button>
          )}
        </div>

        {invitations.length === 0 && (
          <p className="text-fg-muted text-sm">
            Invite people by email. They get a link to join your team.
          </p>
        )}

        {pending.length > 0 && (
          <InvitationGroup label="Pending" count={pending.length}>
            {pending.map((invitation) => {
              const left = daysLeft(invitation.expires_at);

              return (
                <InvitationRow
                  key={invitation.id}
                  invitation={invitation}
                  detail={
                    <>
                      Sent{" "}
                      {formatRelativeDate(invitation.invited_at).toLowerCase()},{" "}
                      <span
                        className={
                          left <= 2 ? "text-fg-warning font-medium" : ""
                        }
                      >
                        {left <= 0
                          ? "expires today"
                          : `${left} ${left === 1 ? "day" : "days"} left`}
                      </span>
                    </>
                  }
                  action={
                    can.manage(invitation.role) && {
                      label: "Revoke",
                      icon: MailRemoveIcon,
                      isDanger: true,
                      onClick: () => revoke(invitation),
                    }
                  }
                />
              );
            })}
          </InvitationGroup>
        )}

        {history.length > 0 && (
          <InvitationGroup label="History" count={history.length}>
            {shownHistory.map((invitation) => {
              const outcome = OUTCOMES[invitation.status];
              const canResend =
                can.manage(invitation.role) &&
                (invitation.status === "expired" ||
                  invitation.status === "revoked");

              return (
                <InvitationRow
                  key={invitation.id}
                  invitation={invitation}
                  isPast
                  detail={`${outcome.label} ${formatShortDate(outcomeDate(invitation))}`}
                  action={
                    canResend && {
                      label: "Resend",
                      icon: RecoveryMailIcon,
                      onClick: () => resend(invitation),
                    }
                  }
                />
              );
            })}
            {history.length > shownHistory.length && (
              <li>
                <button
                  type="button"
                  onClick={() => setShowAllHistory(true)}
                  className="text-fg-muted hover:text-fg hover:bg-hover w-full
                    cursor-pointer rounded-b-xl px-4 py-2.5 text-sm font-medium"
                >
                  Show all {history.length}
                </button>
              </li>
            )}
          </InvitationGroup>
        )}
      </div>
      {isDrawer && (
        <div className="border-border-subtle shrink-0 border-t px-3 pt-3">
          <Button
            variant="primary"
            styles="w-full py-2.5 text-sm"
            buttonText="Invite"
            onClick={onInvite}
          >
            <Icon icon={PlusSignIcon} styles="size-4 mr-1.5" />
          </Button>
        </div>
      )}
    </div>
  );
}

function InvitationGroup({ label, count, children }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-fg-muted text-sm font-medium">
        {label} <span className="tabular-nums">{count}</span>
      </h3>
      <ul
        className="bg-bg-raised border-border divide-border-subtle divide-y
          rounded-xl border"
      >
        {children}
      </ul>
    </section>
  );
}

function InvitationRow({ invitation, detail, action, isPast }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span
        aria-hidden="true"
        className={`flex size-9 shrink-0 items-center justify-center
          rounded-full text-xs font-semibold
          ${isPast ? "bg-bg-sunken text-fg-muted" : "bg-primary-subtle text-fg-primary"}`}
      >
        {initials(invitation.email)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-2 text-sm font-medium">
          <span className="truncate">{invitation.email}</span>
          <span
            className="bg-bg-sunken text-fg-muted shrink-0 rounded-md px-1.5
              text-xs leading-5 font-medium capitalize"
          >
            {invitation.role}
          </span>
        </p>
        <p className="text-fg-muted text-xs">{detail}</p>
      </div>
      {action && <RowButton action={action} />}
    </li>
  );
}

function RowButton({ action }) {
  return (
    <button
      type="button"
      onClick={action.onClick}
      className={`border-border-strong bg-bg-input hover:bg-hover shadow-card
        flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border
        py-1.5 pr-3 pl-2.5 text-sm font-medium
        ${action.isDanger ? "text-fg-danger" : "text-fg"}`}
    >
      <Icon icon={action.icon} styles="size-4" />
      {action.label}
    </button>
  );
}
