import { PlusSignIcon } from "@hugeicons/core-free-icons";
import { Button, Drawer, DrawerContent, Icon } from "@reservations/components";
import { teamMutations } from "@reservations/jabulani/api/team";
import { SidePanel } from "@reservations/jabulani/components";
import { useAuth } from "@reservations/jabulani/lib";
import { useToast, useWindowSize } from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import NewInvitationDialog from "../../-components/NewInvitationDialog";

const STATUS_STYLES = {
  accepted: "text-fg-success",
  declined: "text-fg-danger",
  revoked: "text-fg-muted",
  expired: "text-fg-muted",
};

const STATUS_LABELS = {
  accepted: "accepted",
  declined: "declined",
  revoked: "revoked",
  expired: "expired",
};

const STATUS_DATES = {
  accepted: "accepted_at",
  declined: "declined_at",
  revoked: "revoked_at",
  expired: "expires_at",
};

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function formatDate(date) {
  return date ? dateFormat.format(new Date(date)) : "";
}

export default function InvitationsPanel({ isOpen, onClose, invitations }) {
  const { isWindowSmall } = useWindowSize();
  const [showInviteDialog, setShowInviteDialog] = useState(false);

  const content = (
    <Invitations
      invitations={invitations}
      onInvite={() => setShowInviteDialog(true)}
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
          <DrawerContent>{content}</DrawerContent>
        </Drawer>
      ) : (
        <SidePanel isOpen={isOpen} onClose={onClose} styles="w-md">
          <div className="h-full overflow-y-auto p-5">{content}</div>
        </SidePanel>
      )}
    </>
  );
}

function Invitations({ invitations, onInvite }) {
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
  const history = invitations.filter(
    (invitation) => invitation.status !== "pending"
  );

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
    <div className="flex w-full flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold">Invitations</h2>
        <Button
          variant="primary"
          styles="py-2 pr-3 pl-2.5 text-sm"
          buttonText="Invite"
          onClick={onInvite}
        >
          <Icon icon={PlusSignIcon} styles="size-4 mr-1.5" />
        </Button>
      </div>

      {invitations.length === 0 && (
        <p className="text-fg-muted text-sm">
          Invite people by email. They get a link to join your team.
        </p>
      )}

      {pending.length > 0 && (
        <InvitationGroup label="Pending" count={pending.length}>
          {pending.map((invitation) => (
            <InvitationRow
              key={invitation.id}
              invitation={invitation}
              detail={`invited ${formatDate(invitation.invited_at)}, expires ${formatDate(invitation.expires_at)}`}
              action={
                can.manage(invitation.role) && (
                  <RowButton
                    danger
                    label="Revoke"
                    onClick={() => revoke(invitation)}
                  />
                )
              }
            />
          ))}
        </InvitationGroup>
      )}

      {history.length > 0 && (
        <InvitationGroup label="History" count={history.length}>
          {history.map((invitation) => {
            const canResend =
              can.manage(invitation.role) &&
              (invitation.status === "expired" ||
                invitation.status === "revoked");

            return (
              <InvitationRow
                key={invitation.id}
                invitation={invitation}
                isMuted
                detail={
                  <span className={STATUS_STYLES[invitation.status]}>
                    {STATUS_LABELS[invitation.status]}{" "}
                    {formatDate(invitation[STATUS_DATES[invitation.status]])}
                  </span>
                }
                action={
                  canResend && (
                    <RowButton
                      label="Resend"
                      onClick={() => resend(invitation)}
                    />
                  )
                }
              />
            );
          })}
        </InvitationGroup>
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

function InvitationRow({ invitation, detail, action, isMuted }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p
          className={`truncate text-sm font-medium
            ${isMuted ? "text-fg-muted" : ""}`}
        >
          {invitation.email}
        </p>
        <p className="text-fg-muted text-xs">
          <span className="capitalize">{invitation.role}</span>, {detail}
        </p>
      </div>
      {action}
    </li>
  );
}

function RowButton({ label, onClick, danger }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`border-border-strong hover:bg-hover shrink-0 cursor-pointer
        rounded-lg border px-2.5 py-1 text-xs font-medium
        ${danger ? "text-fg-danger" : "text-fg"}`}
    >
      {label}
    </button>
  );
}
