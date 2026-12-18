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
import { If, t, v } from "../template";
import EmailTailwind from "../components/EmailTailwind";
import Footer from "../components/Footer";

void React;

// Tailwind's default font-sans, which the app uses, with the platform UI fonts
// spelled out for mail clients that don't understand system-ui.
const appFont =
  'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

// Our own brand, same placeholder as the other emails until the real logo exists.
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

function DetailRow({ label, value, last }) {
  return (
    <Row className={last ? "" : "mb-3"}>
      <Column className="w-[120px] pr-3 align-top max-sm:block max-sm:w-full max-sm:pr-0">
        <Text className="m-0 text-[14px] leading-[22px] text-fg-muted">
          {label}
        </Text>
      </Column>
      <Column className="align-top max-sm:block max-sm:w-full">
        <Text className="m-0 text-[15px] leading-[22px] font-semibold text-fg">
          {value}
        </Text>
      </Column>
    </Row>
  );
}

export default function BookingCancellation() {
  return (
    <EmailTailwind>
      <Html>
        <Head />
        <Preview>{t("BookingCancellation.preview")}</Preview>
        <Body
          className="m-0 bg-canvas py-8 text-fg"
          style={{ fontFamily: appFont }}
        >
          <Container className="mx-auto max-w-[480px] px-2">
            <BrandHeader />

            <Section
              className="border border-solid border-border bg-bg-raised px-7 max-sm:px-5
                pt-7 pb-7"
              style={{ borderRadius: "16px" }}
            >
              <Heading
                as="h1"
                className="m-0 mb-3 text-[26px] leading-[32px] font-bold text-fg"
                style={{ letterSpacing: "-0.02em" }}
              >
                {t("BookingCancellation.heading")}
              </Heading>
              <Text className="m-0 mb-7 text-[15px] leading-[24px] text-fg-muted">
                {t("BookingCancellation.main_text")}
              </Text>

              {/* The same ticket as the confirmation, voided: the time is
                  struck through and the ticket keeps no colour. */}
              <Section
                className="border border-solid border-border"
                style={{ borderRadius: "12px" }}
              >
                <Section
                  className="bg-bg-sunken px-6 max-sm:px-4 py-5 border-0 border-b
                    border-dashed border-border-strong"
                  style={{
                    borderTopLeftRadius: "12px",
                    borderTopRightRadius: "12px",
                  }}
                >
                  <Row>
                    <Column className="align-top">
                      <Text className="m-0 text-[15px] leading-[22px] font-semibold text-fg-muted">
                        {v("Date")}
                      </Text>
                    </Column>
                    <Column className="align-top" align="right">
                      <Text className="m-0 text-[15px] leading-[22px] font-semibold text-fg-danger">
                        {t("BookingCancellation.cancelled")}
                      </Text>
                    </Column>
                  </Row>
                  <Text
                    className="m-0 text-[40px] leading-[48px] max-sm:text-[32px] max-sm:leading-[40px] font-bold
                      text-fg-muted"
                    style={{
                      letterSpacing: "-0.03em",
                      textDecoration: "line-through",
                      textDecorationThickness: "3px",
                    }}
                  >
                    {v("Time")}
                  </Text>
                  <Text className="m-0 text-[13px] leading-[20px] text-fg-muted">
                    {v("TimeZone")}
                  </Text>
                </Section>
                <Section className="px-6 max-sm:px-4 py-5">
                  <Row className="mb-3">
                    <Column className="w-[120px] pr-3 align-top max-sm:block max-sm:w-full max-sm:pr-0">
                      <Text className="m-0 text-[14px] leading-[22px] text-fg-muted">
                        {t("BookingCancellation.where")}
                      </Text>
                    </Column>
                    <Column className="align-top max-sm:block max-sm:w-full">
                      <Text className="m-0 text-[15px] leading-[22px] font-semibold text-fg">
                        {v("MerchantName")}
                      </Text>
                      <Text className="m-0 text-[14px] leading-[20px] text-fg-muted">
                        {v("Location")}
                      </Text>
                    </Column>
                  </Row>
                  <DetailRow
                    label={t("BookingCancellation.service_name")}
                    value={v("ServiceName")}
                    last
                  />
                  <If field="Reason">
                    <Row className="mt-3">
                      <Column className="w-[120px] pr-3 align-top max-sm:block max-sm:w-full max-sm:pr-0">
                        <Text className="m-0 text-[14px] leading-[22px] text-fg-danger">
                          {t("BookingCancellation.reason")}
                        </Text>
                      </Column>
                      <Column className="align-top max-sm:block max-sm:w-full">
                        <Text className="m-0 text-[15px] leading-[22px] font-semibold text-fg">
                          {v("Reason")}
                        </Text>
                      </Column>
                    </Row>
                  </If>
                </Section>
              </Section>

              <Section className="mt-7">
                <Button
                  href={v("NewBookingLink")}
                  className="bg-primary px-5 py-3 text-[15px] font-semibold
                    text-fg-on-primary"
                  style={{ borderRadius: "8px" }}
                >
                  {t("BookingCancellation.primary_button")}
                </Button>
              </Section>

              <Text className="m-0 mt-5 text-[13px] leading-[20px] text-fg-muted">
                {t("BookingCancellation.contact_note")}
              </Text>
            </Section>

            <Footer />
          </Container>
        </Body>
      </Html>
    </EmailTailwind>
  );
}
