import { legal } from "@/lib/legal";
import { LegalPage, type LegalSection, legalMetadata, MarketsLabel } from "@/components/v2/legal/legal-page";

export const metadata = legalMetadata(
  "Privacy Policy",
  "What /markets collects, why, where it is stored, who it is shared with, and the rights you have over it.",
);

const P = ({ children }: { readonly children: string }) => (
  <span className="placeholder">{children}</span>
);

// Keep public wording aligned with activation of the daily cleanup job.
export const dynamic = 'force-dynamic';
const contentCleanupEnabled = () => process.env.RETENTION_CLEANUP_ENABLED === 'true';

const sections: readonly LegalSection[] = [
  {
    id: "scope",
    title: "Who this policy covers",
    body: (
      <>
        <p>
          This policy explains how <P>{legal.companyName}</P> (“we”, “us”) handles personal data
          when you use <MarketsLabel /> (the “Service”): the account application at {legal.appUrl},
          the connector used by AI assistants, and the emails we send. Our website at{" "}
          {legal.marketingUrl} has its own{" "}
          <a href={`${legal.marketingUrl}/privacy`}>privacy policy</a>, which covers its waitlist and
          analytics. This policy is written to meet the Digital Personal Data Protection Act, 2023 and the
          Information Technology Act, 2000. We are the data fiduciary for the data described here.
        </p>
        <p>
          The policy does not cover Zerodha, Anthropic, OpenAI, Meta or any other company whose
          products
          you use alongside the Service. Their own policies apply to what they collect.
        </p>
      </>
    ),
  },
  {
    id: "data",
    title: "What we collect",
    body: (
      <>
        <h3>Account</h3>
        <ul>
          <li>Your email address, and the date you created the account.</li>
          <li>
            A one-way hash of each sign-in code we send you, with its expiry and the time it was
            used. We never store the code itself.
          </li>
        </ul>
        <h3>Zerodha connection</h3>
        <ul>
          <li>
            Your Zerodha client ID and the display name Zerodha returns, the time you connected, and
            when the session is expected to end.
          </li>
          <li>
            The Kite Connect session token Zerodha issues for your account, stored encrypted
            (AES-256-GCM). It is decrypted only inside our server at the moment a request is made to
            Zerodha on your behalf. We never receive your Zerodha password, PIN, two-factor code,
            bank details or PAN.
          </li>
        </ul>
        <h3>Use of the Service through an AI assistant</h3>
        <ul>
          <li>
            The programs your AI assistant sends to run. We keep each one on the server for up to 24
            hours so failures can be diagnosed, then delete it. We do not store the data those
            programs fetch from Zerodha, nor what they print, beyond returning it to the assistant.
          </li>
          <li>
            Files a program chooses to save in your private workspace on our server, until you
            delete them or your account is deleted. This does not apply
            to the connector at mcp-server.slash.markets, which Muse uses and which you can also add in
            Claude: programs sent through it start in an empty folder that is deleted when they end.
          </li>
          <li>
            The connector registration your AI assistant creates (its name and redirect addresses),
            what you allowed it to do, and one-way hashes of the access and refresh tokens we issue
            to it.
          </li>
        </ul>
        <h3>Chats in our web application</h3>
        <p>
          When you chat on our website, we store your messages, assistant replies, titles and tool
          activity in our application database so you can reopen conversations. Replies and tool
          results may include your connected account data. The agent runtime also holds workflow
          state used to continue conversations. This differs from the external AI connector, whose
          printed results are returned to the AI provider as described above.
        </p>
        <h3>Watchers</h3>
        <ul>
          <li>
            Each watcher’s symbol, description, the program that evaluates it, its schedule and
            market, the value it reported at each check, the history of alerts it raised, and
            which connector address it was created through.
          </li>
        </ul>
        <h3>Technical</h3>
        <ul>
          <li>
            Server logs with the IP address, request path, timestamp and user agent of requests to
            the Service, kept for security, troubleshooting and as Indian cybersecurity rules
            require: 180 days, then deleted within about two weeks.
          </li>
          <li>
            Email content and delivery metadata (address, subject, delivery status) held by Resend,
            and notification content and delivery records held in our application database.
          </li>
        </ul>
        <h3>Product analytics</h3>
        <ul>
          <li>
            Usage events we define ourselves — for example that you signed in, connected Zerodha,
            started a chat, or that an assistant reply took a number of steps and cost a number of
            tokens — and the pages you open (without query strings), linked to a random account
            identifier. We send these to PostHog to understand how the Service is used. They never
            include your messages, the assistant’s answers, your holdings or any other Zerodha data.
            We do not record your screen or sessions, and we do not capture clicks automatically.
          </li>
          <li>
            Your email address, stored in PostHog against that account identifier, so that we can
            tell which account a usage record belongs to.
          </li>
          <li>
            A topic label for each chat: a category (for example “backtest” or “options analysis”)
            and one short sentence describing what the chat is about. The label is written by an AI
            model from Anthropic, the provider that also answers the chat, and only the label is
            sent to PostHog. It can name an index, stock or commodity you asked about. It is written
            to leave out quantities you hold, amounts of money and personal details, and it never
            contains your messages or the assistant’s answers.
          </li>
          <li>
            Error reports: when a page or our servers hit an unexpected error, we send PostHog the
            error type, a technical message and where in our code it happened, so we can fix it.
            Before sending, we remove email addresses, tokens, keys and the values a failed
            database operation was writing, so reports do not contain your messages or Zerodha data.
          </li>
        </ul>
        <p>
          We use no advertising trackers. The application keeps your sign-in session in your
          browser’s local storage. PostHog’s analytics identifier is kept in local storage and in a
          cookie that our website at {legal.marketingUrl} and this application share. It lets us
          see that a visit to the website and a later sign-up came from the same browser, including
          the link that brought you to us. Once you sign in, that earlier website visit is linked to
          your account. You can block or delete the cookie in your browser settings.
        </p>
      </>
    ),
  },
  {
    id: "purpose",
    title: "Why we use it and on what basis",
    body: (
      <>
        <div className="legal-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Purpose</th>
                <th>Data</th>
                <th>Basis</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Signing you in and securing your account</td>
                <td>Email, sign-in code hashes, server logs</td>
                <td>Performance of our agreement with you; legitimate security interest</td>
              </tr>
              <tr>
                <td>Reading your Zerodha account and market data for you</td>
                <td>Zerodha client ID, encrypted session token</td>
                <td>Your consent, given when you log in to Zerodha through the Service</td>
              </tr>
              <tr>
                <td>Answering chats in our web application</td>
                <td>Messages, replies, tool results, web-search queries</td>
                <td>Performance of our agreement with you</td>
              </tr>
              <tr>
                <td>Running the programs your AI assistant sends</td>
                <td>Programs, workspace files, connector tokens</td>
                <td>Performance of our agreement with you</td>
              </tr>
              <tr>
                <td>Checking watchers and emailing alerts</td>
                <td>Watcher definitions and results, email address</td>
                <td>Your consent, given when you ask the assistant to create a watcher</td>
              </tr>
              <tr>
                <td>Telling you when your Zerodha session has ended</td>
                <td>Email address, connection status</td>
                <td>Performance of our agreement with you</td>
              </tr>
              <tr>
                <td>Preventing abuse and keeping the Service available</td>
                <td>Server logs, request counts</td>
                <td>Legitimate interest; legal obligation</td>
              </tr>
              <tr>
                <td>Understanding usage and improving product reliability, beyond answering your requests</td>
                <td>PostHog usage events, account identifier and email, chat-topic labels, sanitized error reports</td>
                <td>
                  Our legitimate interest in understanding how the Service is used and fixing
                  faults. This processing is not needed to answer your requests; you may object
                  to it or request erasure by contacting us
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>We do not sell personal data and we do not use it for advertising.</p>
      </>
    ),
  },
  {
    id: "sharing",
    title: "Who we share it with",
    body: (
      <>
        <ul>
          <li>
            <strong>Zerodha Broking Limited.</strong> Every read request made on your behalf is sent
            to Zerodha’s Kite Connect interface with your session token. Zerodha sees that the
            Service is accessing your account.
          </li>
          <li>
            <strong>Your AI Provider (for example Anthropic, OpenAI or Meta).</strong> Whatever a
            program
            prints is returned to the AI assistant you connected and becomes part of your
            conversation with that provider. This can include positions, holdings, funds, order
            history and market data. We do not control how your AI Provider stores or uses it;
            review its policy and settings.
          </li>
          <li>
            <strong>Anthropic, for chats in our web application.</strong> When you chat on our
            website, your messages, the conversation so far and the results of the tools the
            assistant runs are sent to Anthropic (United States), whose AI model writes the
            replies and the chat-topic labels. This can include positions, holdings, funds, order
            history and market data from your connected account. Anthropic processes this as our
            service provider under its commercial terms.
          </li>
          <li>
            <strong>Tavily, for web search in our web application.</strong> When the assistant
            looks up news or background on the web, the search query it writes is sent to Tavily
            (United States). A query can name a stock, index or topic you asked about. We do not
            send Tavily your email, account identifier or Zerodha data.
          </li>
          <li>
            <strong>Service providers that host and operate the Service</strong>, acting on our
            instructions under contract: DigitalOcean (database hosting and connector and
            watcher servers, Bangalore, India), Vercel (website and account application hosting,
            United States), Resend (email delivery, United States), and PostHog (product
            analytics and error reports, United States).
          </li>
          <li>
            <strong>Authorities and others when required</strong> to comply with law, a court order
            or a regulator’s request, to enforce our Terms, or to protect the rights, property or
            safety of users, the public or us.
          </li>
          <li>
            <strong>A successor</strong> if the Service is merged, acquired or sold, with notice to
            you before your data becomes subject to a different policy.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "transfers",
    title: "Where your data is stored",
    body: (
      <p>
        Account, connection, watcher and web-chat records are stored in a database in Bangalore,
        India. The connector and watcher servers that run programs and hold the encrypted session
        token in memory are also in Bangalore. The website and account application are served from
        the United States and
        from edge locations near you. Emails are sent from the United States. Web-application chats
        are processed by Anthropic, web-search queries by Tavily and analytics by PostHog, all in
        the United States. By using the Service
        you consent to this processing outside India, which we carry out under contracts that
        require our providers to protect your data.
      </p>
    ),
  },
  {
    id: "retention",
    title: "How long we keep it",
    body: (
      <div className="legal-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Data</th>
              <th>Retention</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Account (email)</td>
              <td>While your account exists; deletion requests are handled within 30 days. We do not currently automatically delete inactive accounts.</td>
            </tr>
            <tr>
              <td>Sign-in code hashes</td>
              <td>Deleted within 7 days of expiry</td>
            </tr>
            <tr>
              <td>Zerodha session token</td>
              <td>
                Replaced on each login; erased when you disconnect, when Zerodha reports the session
                ended, or when your account is deleted
              </td>
            </tr>
            <tr>
              <td>Zerodha client ID and display name</td>
              <td>
                While your account exists, including after you disconnect, so the account page can
                show which Zerodha account was linked. Erased when your account is deleted or on
                an erasure request.
              </td>
            </tr>
            <tr>
              <td>Programs sent by your AI assistant</td>
              <td>Up to 24 hours</td>
            </tr>
            <tr>
              <td>Workspace files</td>
              <td>
                Until you delete them or your account is deleted. No files are kept for programs sent
                through the connector at mcp-server.slash.markets (Muse, and Claude at that address).
              </td>
            </tr>
            <tr>
              <td>Connector tokens</td>
              <td>
                Access tokens 1 hour, refresh tokens 30 days; records purged a day after expiry.
                At mcp-server.slash.markets, both end at once when your assistant tells us that you
                disconnected.
              </td>
            </tr>
            <tr>
              <td>Connector registration (assistant name and redirect addresses)</td>
              <td>
                Kept while the connector may still be used; it is not removed automatically when
                its tokens expire. It identifies the AI assistant application, not you, and holds
                no account data. We remove it on request.
              </td>
            </tr>
            <tr>
              <td>Watchers and alert history</td>
              <td>
                Until your account is deleted or you ask us to erase them, including watchers that
                have ended or that you cancelled. A watcher created through
                mcp-server.slash.markets is deleted with its alert history when you disconnect the
                assistant you created it in (Muse or Claude).
              </td>
            </tr>
            <tr>
              <td>Values recorded at each check of a watcher</td>
              <td>90 days, also when the watcher itself has been deleted</td>
            </tr>
            <tr>
              <td>Server logs</td>
              <td>180 days, as Indian cybersecurity rules (CERT-In) require, then deleted within about two weeks</td>
            </tr>
            <tr>
              <td>PostHog usage events, chat-topic labels and error reports</td>
              <td>
                12-month event retention on the Free plan. Expired events are removed through
                PostHog’s monthly cleanup, rather than immediately at expiry; physical deletion
                can take up to about two additional months. Person profiles follow the separate
                rule below.
              </td>
            </tr>
            <tr>
              <td>PostHog person profiles (account identifier and email)</td>
              <td>
                Until your account is deleted or you request erasure. We handle requests within
                30 days and request deletion of the profile and associated events. Event expiry
                alone does not delete a profile.
              </td>
            </tr>
            <tr>
              <td>Web-app conversation history</td>
              <td>
                Until you delete the conversation or your account. Deleting a conversation hides
                it immediately. <ChatCleanupRetention /> The runtime’s workflow state is a
                separate copy; contact us to request erasure of all copies rather than only hiding
                a conversation.
              </td>
            </tr>
            <tr>
              <td>Transactional email content and delivery logs at Resend</td>
              <td>
                30 days on Resend’s standard Free, Pro and Scale plans. This covers sent emails,
                not support inbox conversations. For an earlier erasure request we contact Resend
                where provider assistance is required.
              </td>
            </tr>
            <tr>
              <td>Notification content in our application database</td>
              <td><MailCleanupRetention /> Minimal scheduling and delivery records remain while
                needed to prevent duplicate notifications, until account deletion or an erasure
                request.
                The same applies to emails of watchers that have been deleted.</td>
            </tr>
          </tbody>
        </table>
      </div>
    ),
  },
  {
    id: "security",
    title: "How we protect it",
    body: (
      <ul>
        <li>All traffic to the Service is encrypted in transit (TLS).</li>
        <li>
          Zerodha session tokens are encrypted at rest with AES-256-GCM under a key held only on our
          servers; sign-in codes and connector tokens are stored as one-way hashes.
        </li>
        <li>
          Programs run in a separate process with no access to your Zerodha token, other users’ data
          or our configuration; they reach Zerodha only through a gateway that enforces read-only
          access and rate limits.
        </li>
        <li>
          Servers are hardened (least-privilege service accounts, restricted filesystem, firewalled
          ports) and access to production data is limited to the people who operate the Service.
        </li>
        <li>
          The Service is open source, so its handling of your data can be inspected at{" "}
          {legal.openSourceUrl}.
        </li>
      </ul>
    ),
  },
  {
    id: "rights",
    title: "Your rights and choices",
    body: (
      <>
        <p>Under the Digital Personal Data Protection Act, 2023 you may:</p>
        <ul>
          <li>ask for a summary of the personal data we hold about you and how it is used;</li>
          <li>ask us to correct or update it;</li>
          <li>
            ask us to erase it, subject to any record we must keep by law, by asking us to delete
            your account;
          </li>
          <li>withdraw consent at any time, with effect for the future;</li>
          <li>nominate a person to exercise these rights on your behalf if you cannot;</li>
          <li>
            complain to us through the Grievance Officer below and, if unresolved, to the Data
            Protection Board of India.
          </li>
        </ul>
        <p>You can act on most of these yourself:</p>
        <ul>
          <li>
            <strong>Stop Zerodha access:</strong> choose Disconnect on your account page. The stored
            token is erased immediately.
          </li>
          <li>
            <strong>Stop watchers:</strong> pause or cancel them on your account page, or in the
            chat if your assistant uses mcp-server.slash.markets (Muse, or Claude at that address).
          </li>
          <li>
            <strong>Stop the AI connector:</strong> remove the connector in your AI assistant’s
            settings; its tokens expire and are purged.
          </li>
          <li>
            <strong>Disconnect Muse, or Claude at mcp-server.slash.markets:</strong> the access of that
            assistant ends at once and the watchers you created in it through that address are
            deleted. Watchers created in the other assistant stay: disconnecting Muse does not touch
            the ones from Claude, and the other way round. If your assistant does not tell us that you
            disconnected, this
            happens when its login ends, at the latest 30 days after it was last renewed. Your{" "}
            <MarketsLabel /> account, your Zerodha connection and your other watchers stay, and so
            do alert emails we have stored, for the time given in section 6. To have those erased
            as well, write to us.
          </li>
          <li>
            <strong>Delete your account:</strong> email <P>{legal.privacyEmail}</P> from your
            account email. We handle erasure of your account, connection, watchers, workspace,
            web-chat records and associated analytics profiles and events within 30 days,
            subject to records we must retain by law,
            and confirm by email.
          </li>
          <li>
            <strong>Analytics questions or erasure:</strong> email <P>{legal.privacyEmail}</P>.
            There is currently no in-app analytics opt-out switch. Hiding a chat does not itself
            delete its previously collected analytics events or topic labels. Erasure removes
            previously collected records; later use of the Service can create new analytics records.
          </li>
        </ul>
        <p>
          Deletion from active systems does not immediately remove existing disaster-recovery
          backups. Those copies expire on the provider’s backup schedule and are not used for
          ordinary product access. PostHog describes about two weeks for event backups and about
          12 months for its application-data backups; Resend describes seven days. Other hosting
          backups follow their configured recovery windows. We apply erasure requests again if
          affected data is restored.
        </p>
      </>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        The Service is for adults. We do not knowingly collect data from
        anyone under 18. If you believe a minor has created an account, contact us and we will
        delete it.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: (
      <p>
        We may update this policy as the Service changes. The “last updated” date above shows the
        current version. For material changes we will notify you by email or on the account page
        before they take effect.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact and grievance officer",
    body: (
      <>
        <p>
          Privacy questions and requests: <P>{legal.privacyEmail}</P>
        </p>
        <p>
          Grievance Officer under the Information Technology Act, 2000 and the Digital Personal Data
          Protection Act, 2023:
        </p>
        <p>
          <P>{legal.grievanceOfficer}</P>
          <br />
          <P>{legal.companyName}</P>, <P>{legal.registeredAddress}</P>
          <br />
          <P>{legal.grievanceEmail}</P>
        </p>
        <p>We acknowledge grievances within 24 hours and aim to resolve them within 15 days.</p>
      </>
    ),
  },
];

function ChatCleanupRetention() {
  return contentCleanupEnabled()
    ? <>The copy of the conversation content in our application database is scrubbed by a daily job
    after 30 days (normally within 31 days); a minimal deleted-session marker remains to prevent
    reopening it.</>
    : <>Automatic physical cleanup of hidden conversations is not yet enabled; the content remains
    until we process an erasure request or account deletion.</>;
}

function MailCleanupRetention() {
  return contentCleanupEnabled()
    ? <>Email bodies, charts and content payloads are scrubbed by a daily job 30 days after the
    later of the notification’s expiry or send time (normally within 31 days). </>
    : <>Automatic content expiry is not yet enabled; these records remain until we process an
    erasure request or account deletion. </>;
}

export default function PrivacyPage() {
  return (
    <LegalPage lastUpdated={legal.privacyLastUpdated} path="/privacy"
      intro={
        <>
          <p>
            We keep account and connection details, watchers and, when you use our web app, your
            conversations. We also use PostHog for product analytics and error reports, including
            your account email and short chat-topic labels. Analytics events have 12-month
            retention on the Free plan, with a later provider cleanup; profiles require separate
            deletion. We never see your Zerodha password, sell personal data or use it for ads.
            You can contact us to request erasure.
          </p>
          <p>The full policy below is what actually applies.</p>
        </>
      }
      sections={sections}
      title="Privacy Policy"
    />
  );
}
