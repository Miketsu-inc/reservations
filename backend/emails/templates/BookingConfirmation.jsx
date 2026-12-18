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
import EmailTailwind from "../components/EmailTailwind";
import Footer from "../components/Footer";

void React;

const JABULANI_URL = process.env.JABULANI_URL;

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

export default function BookingConfirmation() {
  return (
    <EmailTailwind>
      <Html>
        <Head />
        <Preview>{t("BookingConfirmation.preview")}</Preview>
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
                {t("BookingConfirmation.heading")}
              </Heading>
              <Text className="m-0 mb-7 text-[15px] leading-[24px] text-fg-muted">
                <Choose
                  field="Via"
                  cases={{
                    auto: t("BookingConfirmation.main_text_auto"),
                    merchant: t("BookingConfirmation.main_text_merchant"),
                  }}
                  fallback={t("BookingConfirmation.main_text_approval")}
                />
              </Text>

              <Section
                className="border border-solid border-border"
                style={{ borderRadius: "12px" }}
              >
                <Section
                  className="bg-primary-subtle px-6 max-sm:px-4 py-5 border-0 border-b
                    border-dashed border-border-primary"
                  style={{
                    borderTopLeftRadius: "12px",
                    borderTopRightRadius: "12px",
                  }}
                >
                  <Text className="m-0 text-[15px] leading-[22px] font-semibold text-fg-muted">
                    {v("Date")}
                  </Text>
                  <Text
                    className="m-0 text-[40px] leading-[48px] max-sm:text-[32px] max-sm:leading-[40px] font-bold text-fg"
                    style={{ letterSpacing: "-0.03em" }}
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
                        {t("BookingConfirmation.where")}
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
                  <If field="EmployeeName">
                    <DetailRow
                      label={t("BookingConfirmation.with")}
                      value={v("EmployeeName")}
                    />
                  </If>
                  <DetailRow
                    label={t("BookingConfirmation.service_name")}
                    value={v("ServiceName")}
                  />
                  <DetailRow
                    label={t("BookingConfirmation.price")}
                    value={
                      <Choose
                        field="PriceType"
                        cases={{
                          free: t("Price.free"),
                          from: t("Price.from"),
                        }}
                        fallback={v("Price")}
                      />
                    }
                    last
                  />
                </Section>
              </Section>

              <Section className="mt-7">
                <Button
                  href={`${JABULANI_URL}/calendar`}
                  className="mr-2 mb-2 bg-primary px-5 py-3 text-[15px]
                    font-semibold text-fg-on-primary"
                  style={{ borderRadius: "8px" }}
                >
                  {t("BookingConfirmation.primary_button")}
                </Button>
                <Button
                  href={v("ModifyLink")}
                  className="mb-2 bg-primary-subtle px-5 py-3 text-[15px]
                    font-semibold text-fg-primary"
                  style={{ borderRadius: "8px" }}
                >
                  {t("BookingConfirmation.secondary_button")}
                </Button>
              </Section>

              <Text className="m-0 mt-5 text-[13px] leading-[20px] text-fg-muted">
                {t("BookingConfirmation.modification_note")}
              </Text>
            </Section>

            <Footer />
          </Container>
        </Body>
      </Html>
    </EmailTailwind>
  );
}
