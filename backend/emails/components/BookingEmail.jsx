import React from "react";
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Row,
  Section,
  Text,
} from "react-email";
import { Choose, If, t, v } from "../template";
import EmailTailwind from "./EmailTailwind";
import Footer from "./Footer";

void React;

// Tailwind's font-sans, spelled out for mail clients that don't understand system-ui
const appFont =
  'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

function BrandHeader() {
  return (
    <Section className="mb-4 px-2">
      <Row>
        <Column className="w-[40px]">
          <Img
            src="https://dummyimage.com/64x64/5b5bd6/ffffff.png&text=%20"
            alt="Company Name"
            width="32"
            height="32"
            style={{ borderRadius: "8px" }}
          />
        </Column>
        <Column>
          <Text className="m-0 text-[15px] font-semibold text-fg">
            Company Name
          </Text>
        </Column>
      </Row>
    </Section>
  );
}

export function BookingEmail({ preview, heading, intro, note, children }) {
  return (
    <EmailTailwind>
      <Html>
        <Head />
        <Preview>{preview}</Preview>
        <Body
          className="m-0 bg-canvas py-8 text-fg"
          style={{ fontFamily: appFont }}
        >
          <Container className="mx-auto max-w-[480px] px-2">
            <BrandHeader />

            <Section
              className="border border-solid border-border bg-bg-raised px-7
                pt-7 pb-7 max-sm:px-5"
              style={{ borderRadius: "16px" }}
            >
              <Heading
                as="h1"
                className="m-0 mb-3 text-[26px] leading-[32px] font-bold text-fg"
                style={{ letterSpacing: "-0.02em" }}
              >
                {heading}
              </Heading>
              <Text className="m-0 mb-7 text-[15px] leading-[24px] text-fg-muted">
                {intro}
              </Text>

              {children}

              <Text className="m-0 mt-5 text-[13px] leading-[20px] text-fg-muted">
                {note}
              </Text>
            </Section>

            <Footer />
          </Container>
        </Body>
      </Html>
    </EmailTailwind>
  );
}

export function Ticket({ children }) {
  return (
    <Section
      className="border border-solid border-border"
      style={{ borderRadius: "12px" }}
    >
      {children}
    </Section>
  );
}

const ticketTones = {
  primary: "bg-primary-subtle border-border-primary",
  sunken: "bg-bg-sunken border-border-strong",
};

export function TicketSection({
  tone = "primary",
  top = true,
  className = "py-5",
  children,
}) {
  return (
    <Section
      className={`${ticketTones[tone]} px-6 ${className} border-0 border-b
        border-dashed max-sm:px-4`}
      style={
        top
          ? { borderTopLeftRadius: "12px", borderTopRightRadius: "12px" }
          : undefined
      }
    >
      {children}
    </Section>
  );
}

export function TicketDate({ className = "text-fg-muted", children }) {
  return (
    <Text
      className={`m-0 text-[15px] leading-[22px] font-semibold ${className}`}
    >
      {children}
    </Text>
  );
}

export function TicketTime({ className = "text-fg", style, children }) {
  return (
    <Text
      className={`m-0 text-[40px] leading-[48px] font-bold ${className}
        max-sm:text-[32px] max-sm:leading-[40px]`}
      style={{ letterSpacing: "-0.03em", ...style }}
    >
      {children}
    </Text>
  );
}

export function TicketNote({ children }) {
  return (
    <Text className="m-0 text-[13px] leading-[20px] text-fg-muted">
      {children}
    </Text>
  );
}

// a recurring booking shows its repeat pattern and date range instead of a date
export function DateOrRecurrence() {
  return (
    <If field="Recurrence" otherwise={v("Date")}>
      {v("Recurrence")}
    </If>
  );
}

export function SeriesRange() {
  return (
    <If field="Recurrence">
      <TicketNote>{t("Recurrence.range")}</TicketNote>
    </If>
  );
}

export function TicketDetails({ children }) {
  return <Section className="px-6 py-5 max-sm:px-4">{children}</Section>;
}

export function DetailRow({
  label,
  className = "mb-3",
  labelClassName = "text-fg-muted",
  children,
}) {
  return (
    <Row className={className}>
      <Column className="w-[120px] pr-3 align-top max-sm:block max-sm:w-full max-sm:pr-0">
        <Text className={`m-0 text-[14px] leading-[22px] ${labelClassName}`}>
          {label}
        </Text>
      </Column>
      <Column className="align-top max-sm:block max-sm:w-full">
        {children}
      </Column>
    </Row>
  );
}

export function Value({ children }) {
  return (
    <Text className="m-0 text-[15px] leading-[22px] font-semibold text-fg">
      {children}
    </Text>
  );
}

export function WhereRow({ label }) {
  return (
    <DetailRow label={label}>
      <Value>{v("MerchantName")}</Value>
      <Text className="m-0 text-[14px] leading-[20px] text-fg-muted">
        {v("Location")}
      </Text>
    </DetailRow>
  );
}

export function PriceRow({ label }) {
  return (
    <DetailRow label={label} className="">
      <Value>
        <Choose
          field="PriceType"
          cases={{ free: t("Price.free"), from: t("Price.from") }}
          fallback={v("Price")}
        />
      </Value>
    </DetailRow>
  );
}

export function Actions({ children }) {
  return <Section className="mt-7">{children}</Section>;
}

const buttonTones = {
  primary: "bg-primary text-fg-on-primary",
  secondary: "bg-primary-subtle text-fg-primary",
};

export function ActionButton({
  href,
  tone = "primary",
  className = "",
  children,
}) {
  return (
    <Button
      href={href}
      className={`${className} ${buttonTones[tone]} px-5 py-3 text-[15px]
        font-semibold`}
      style={{ borderRadius: "8px" }}
    >
      {children}
    </Button>
  );
}
