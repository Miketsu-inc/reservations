import React from "react";
import { Choose, If, t, v } from "../template";
import {
  ActionButton,
  Actions,
  BookingEmail,
  DateOrRecurrence,
  DetailRow,
  PriceRow,
  SeriesRange,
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

const JABULANI_URL = process.env.JABULANI_URL;

export default function BookingConfirmation() {
  return (
    <BookingEmail
      preview={t("BookingConfirmation.preview")}
      heading={
        <If field="Recurrence" otherwise={t("BookingConfirmation.heading")}>
          {t("BookingConfirmation.heading_series")}
        </If>
      }
      intro={
        <If
          field="Recurrence"
          otherwise={
            <Choose
              field="Via"
              cases={{
                auto: t("BookingConfirmation.main_text_auto"),
                merchant: t("BookingConfirmation.main_text_merchant"),
              }}
              fallback={t("BookingConfirmation.main_text_approval")}
            />
          }
        >
          {t("BookingConfirmation.main_text_series")}
        </If>
      }
      note={t("BookingConfirmation.modification_note")}
    >
      <Ticket>
        <TicketSection>
          <TicketDate>
            <DateOrRecurrence />
          </TicketDate>
          <TicketTime>{v("Time")}</TicketTime>
          <SeriesRange />
          <TicketNote>{v("TimeZone")}</TicketNote>
        </TicketSection>
        <TicketDetails>
          <WhereRow label={t("BookingConfirmation.where")} />
          <If field="EmployeeName">
            <DetailRow label={t("BookingConfirmation.with")}>
              <Value>{v("EmployeeName")}</Value>
            </DetailRow>
          </If>
          <DetailRow label={t("BookingConfirmation.service_name")}>
            <Value>{v("ServiceName")}</Value>
          </DetailRow>
          <PriceRow label={t("BookingConfirmation.price")} />
        </TicketDetails>
      </Ticket>

      <Actions>
        <ActionButton href={`${JABULANI_URL}/calendar`} className="mr-2 mb-2">
          {t("BookingConfirmation.primary_button")}
        </ActionButton>
        <ActionButton href={v("ModifyLink")} tone="secondary" className="mb-2">
          {t("BookingConfirmation.secondary_button")}
        </ActionButton>
      </Actions>
    </BookingEmail>
  );
}
