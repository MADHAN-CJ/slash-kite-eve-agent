import { legal } from "@/lib/legal";
import { LegalPage, type LegalSection, legalMetadata, MarketsLabel } from "@/components/v2/legal/legal-page";

export const metadata = legalMetadata(
  "Support",
  "How to reach the /markets team, what to include, and where the policies live.",
);

const sections: readonly LegalSection[] = [
  {
    id: "contact",
    title: "Contact us",
    body: (
      <>
        <p>
          Email <a href={`mailto:${legal.supportEmail}`}>{legal.supportEmail}</a> from the address
          you signed in with. We reply within two business days (Indian business hours, Monday to
          Friday).
        </p>
        <p>
          Privacy requests, including account deletion, go to{" "}
          <a href={`mailto:${legal.privacyEmail}`}>{legal.privacyEmail}</a>. Our grievance officer
          under India&apos;s IT rules is {legal.grievanceOfficer} (
          <a href={`mailto:${legal.grievanceEmail}`}>{legal.grievanceEmail}</a>).
        </p>
        <p>
          To report a security problem, write to {legal.securityContact} (
          <a href={`mailto:${legal.securityEmail}`}>{legal.securityEmail}</a>).
        </p>
      </>
    ),
  },
  {
    id: "include",
    title: "What to include",
    body: (
      <ul>
        <li>
          The email address of your <MarketsLabel /> account.
        </li>
        <li>
          Which AI assistant you use (Claude, ChatGPT or Muse) and roughly when the problem happened
          (date
          and time, IST).
        </li>
        <li>
          What you asked and what came back. Never send your Zerodha password, TOTP or any one-time
          code; we will never ask for them.
        </li>
      </ul>
    ),
  },
  {
    id: "common",
    title: "Common questions",
    body: (
      <>
        <p>
          <strong>&ldquo;The session has expired&rdquo;:</strong> Zerodha ends every Kite session
          during its overnight reset. Open the account page at {legal.appUrl}, log in to Zerodha
          again, and your watchers resume by themselves. NSE market data works without this.
        </p>
        <p>
          <strong>Watchers:</strong> your assistant creates them; pausing, resuming and cancelling
          happens on the account page, or in the chat if you use
          Muse, or Claude with the connector at mcp-server.slash.markets. The first check is a baseline
          and never alerts.
        </p>
        <p>
          <strong>Trading:</strong> <MarketsLabel /> never places, modifies or cancels orders for
          you. The "Trade on Kite" button opens Zerodha's own Kite window, where you review and
          place the order yourself. Open it in Safari or Chrome, not an in-app browser.
        </p>
        <p>
          <strong>Disconnecting Muse, or Claude at mcp-server.slash.markets:</strong> the access of
          that assistant ends, and the watchers you created in it through that address are deleted.
          Your account, your Zerodha connection and your other watchers stay, including those
          created in the other assistant.
        </p>
      </>
    ),
  },
  {
    id: "policies",
    title: "Policies and source",
    body: (
      <p>
        <a href="/terms">Terms of Service</a> · <a href="/privacy">Privacy Policy</a> ·{" "}
        <a href={legal.museDocsUrl}>Documentation of the connector at mcp-server.slash.markets</a> ·
        the server is open source at <a href={legal.openSourceUrl}>{legal.openSourceUrl}</a>.
      </p>
    ),
  },
];

export default function SupportPage() {
  return (
    <LegalPage path="/support"
      intro={
        <p>
          Help with your <MarketsLabel /> account, the Zerodha connection, watchers, or the
          connector in Claude, ChatGPT and Muse.
        </p>
      }
      sections={sections}
      title="Support"
    />
  );
}
