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

export default function BookingPending() {
  return (
    <BookingEmail
      preview={t("BookingPending.preview")}
      heading={t("BookingPending.heading")}
      intro={
        <If field="AddedByMerchant" otherwise={t("BookingPending.main_text")}>
          {t("BookingPending.main_text_merchant")}
        </If>
      }
      note={t("BookingPending.modification_note")}
    >
      <Ticket>
        <TicketSection tone="sunken">
          <TicketDate>{v("Date")}</TicketDate>
          <TicketTime>{v("Time")}</TicketTime>
          <TicketNote>{v("TimeZone")}</TicketNote>
        </TicketSection>
        <TicketDetails>
          <WhereRow label={t("BookingPending.where")} />
          <DetailRow label={t("BookingPending.service_name")}>
            <Value>{v("ServiceName")}</Value>
          </DetailRow>
          <PriceRow label={t("BookingPending.price")} />
        </TicketDetails>
      </Ticket>

      <Actions>
        <ActionButton href={v("ModifyLink")}>
          {t("BookingPending.primary_button")}
        </ActionButton>
      </Actions>
    </BookingEmail>
  );
}
