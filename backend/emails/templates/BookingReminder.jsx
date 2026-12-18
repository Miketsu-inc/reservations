import React from "react";
import { If, t, v } from "../template";
import {
  ActionButton,
  Actions,
  BookingEmail,
  DetailRow,
  PriceRow,
  Ticket,
  TicketDate,
  TicketDetails,
  TicketNote,
  TicketSection,
  TicketTime,
  Value,
  WhereRow,
} from "../components/BookingEmail";

void React;

// sent 24 hours before the booking, so "tomorrow" always holds
export default function BookingReminder() {
  return (
    <BookingEmail
      preview={t("BookingReminder.preview")}
      heading={t("BookingReminder.heading")}
      intro={t("BookingReminder.main_text")}
      note={t("BookingReminder.cant_make_it_note")}
    >
      <Ticket>
        <TicketSection>
          <TicketDate>{v("Date")}</TicketDate>
          <TicketTime>{v("Time")}</TicketTime>
          <TicketNote>{v("TimeZone")}</TicketNote>
        </TicketSection>
        <TicketDetails>
          <WhereRow label={t("BookingReminder.where")} />
          <If field="EmployeeName">
            <DetailRow label={t("BookingReminder.with")}>
              <Value>{v("EmployeeName")}</Value>
            </DetailRow>
          </If>
          <DetailRow label={t("BookingReminder.service_name")}>
            <Value>{v("ServiceName")}</Value>
          </DetailRow>
          <PriceRow label={t("BookingReminder.price")} />
        </TicketDetails>
      </Ticket>

      <Actions>
        <ActionButton href={v("DirectionsLink")} className="mr-2 mb-2">
          {t("BookingReminder.primary_button")}
        </ActionButton>
        <ActionButton href={v("ModifyLink")} tone="secondary" className="mb-2">
          {t("BookingReminder.secondary_button")}
        </ActionButton>
      </Actions>
    </BookingEmail>
  );
}
