import React from "react";
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Preview,
  Row,
  Section,
  Text,
} from "react-email";
import { t, v } from "../template";
import EmailTailwind from "../components/EmailTailwind";
import Footer from "../components/Footer";

void React;

const JABULANI_URL = process.env.JABULANI_URL;

// Hex instead of the oklch theme tokens: many mail clients ignore oklch.
const ink = "#18332A";
const muted = "#5D6F68";
const page = "#EDF2EF";
const green = "#1C7A52";
const mint = "#E3F2EA";
const rule = "#D5E2DB";

const fontFamily = "Figtree, 'Helvetica Neue', Helvetica, Arial, sans-serif";

// Figtree is a variable font split by script; latin-ext covers Hungarian ő/ű.
// Clients that block web fonts fall back to Helvetica/Arial.
const figtree = "https://fonts.gstatic.com/s/figtree/v9/_Xms-HUzqDCFdgfMm";
const fontFaces = `
@font-face {
  font-family: 'Figtree';
  font-style: normal;
  font-weight: 400 700;
  src: url(${figtree}4q9DbZs.woff2) format('woff2');
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1E00-1E9F, U+2C60-2C7F, U+A720-A7FF;
}
@font-face {
  font-family: 'Figtree';
  font-style: normal;
  font-weight: 400 700;
  src: url(${figtree}4S9DQ.woff2) format('woff2');
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2212;
}
`;

function DetailRow({ label, value, last }) {
  return (
    <Row className={last ? "" : "mb-3"}>
      <Column className="w-[96px] align-top">
        <Text
          className="m-0 text-[14px] leading-[22px]"
          style={{ color: muted }}
        >
          {label}
        </Text>
      </Column>
      <Column className="align-top">
        <Text
          className="m-0 text-[15px] leading-[22px] font-semibold"
          style={{ color: ink }}
        >
          {value}
        </Text>
      </Column>
    </Row>
  );
}

export default function BookingStatusConfirmed() {
  return (
    <EmailTailwind>
      <Html>
        <Head>
          <style>{fontFaces}</style>
        </Head>
        <Preview>{t("BookingStatusConfirmed.preview")}</Preview>
        <Body
          className="m-0 py-8"
          style={{ backgroundColor: page, fontFamily, color: ink }}
        >
          <Container className="mx-auto max-w-[480px] px-2">
            <Section className="mb-4 px-2">
              <Row>
                <Column className="w-[40px]">
                  <Img
                    src="https://dummyimage.com/64x64/18332a/ffffff.png&text=%20"
                    alt="Company Name"
                    width="32"
                    height="32"
                    style={{ borderRadius: "8px" }}
                  />
                </Column>
                <Column>
                  <Text
                    className="m-0 text-[15px] font-semibold"
                    style={{ color: ink }}
                  >
                    Company Name
                  </Text>
                </Column>
              </Row>
            </Section>

            <Section
              className="bg-white px-7 pt-8 pb-7"
              style={{ borderRadius: "16px" }}
            >
              <Heading
                as="h1"
                className="m-0 mb-3 text-[28px] leading-[34px] font-bold"
                style={{ color: ink, letterSpacing: "-0.02em" }}
              >
                {t("BookingStatusConfirmed.heading")}
              </Heading>

              <Text
                className="m-0 mb-7 text-[15px] leading-[24px]"
                style={{ color: muted }}
              >
                {t("BookingStatusConfirmed.main_text")}
              </Text>

              <Section
                style={{ border: `1px solid ${rule}`, borderRadius: "12px" }}
              >
                <Section
                  className="px-6 pt-5 pb-5"
                  style={{
                    backgroundColor: mint,
                    borderTopLeftRadius: "12px",
                    borderTopRightRadius: "12px",
                    borderBottom: `1px dashed ${green}`,
                  }}
                >
                  <Text
                    className="m-0 text-[15px] leading-[22px] font-semibold"
                    style={{ color: green }}
                  >
                    {v("Date")}
                  </Text>
                  <Text
                    className="m-0 text-[40px] leading-[48px] font-bold"
                    style={{
                      color: ink,
                      letterSpacing: "-0.03em",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {v("Time")}
                  </Text>
                  <Text
                    className="m-0 text-[13px] leading-[20px]"
                    style={{ color: muted }}
                  >
                    {v("TimeZone")}
                  </Text>
                </Section>

                <Section className="px-6 pt-5 pb-5">
                  <DetailRow
                    label={t("BookingStatusConfirmed.service_name")}
                    value={v("ServiceName")}
                  />
                  <DetailRow
                    label={t("BookingStatusConfirmed.location")}
                    value={v("Location")}
                    last
                  />
                </Section>
              </Section>

              <Section className="mt-7">
                <Button
                  href={`${JABULANI_URL}/calendar`}
                  className="mr-2 mb-2 px-5 py-3 text-[15px] font-semibold"
                  style={{
                    backgroundColor: green,
                    color: "#FFFFFF",
                    borderRadius: "10px",
                  }}
                >
                  {t("BookingStatusConfirmed.primary_button")}
                </Button>
                <Button
                  href={v("ModifyLink")}
                  className="mb-2 px-5 py-3 text-[15px] font-semibold"
                  style={{
                    backgroundColor: "#FFFFFF",
                    color: ink,
                    border: `1px solid ${rule}`,
                    borderRadius: "10px",
                  }}
                >
                  {t("BookingStatusConfirmed.secondary_button")}
                </Button>
              </Section>

              <Hr className="my-6" style={{ borderColor: rule }} />

              <Text
                className="m-0 text-[13px] leading-[20px]"
                style={{ color: muted }}
              >
                {t("BookingStatusConfirmed.modification_note")}
              </Text>
            </Section>

            <Footer />
          </Container>
        </Body>
      </Html>
    </EmailTailwind>
  );
}
