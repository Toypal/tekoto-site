import ClientLoader from "./client-loader";
import SupportChat from "./support-chat";
import CatalogueInvite from "./catalogue-invite";

export default function Home() {
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <div className="demo-bar"><span>TEKOTO UK</span><span>A camper in minutes, not months.</span></div>
    <header className="site-header">
      <a href="#home" className="brand" aria-label="Tekoto home"><strong>Tek</strong><span>oto</span></a>
    </header>
    <main id="main" tabIndex={-1}></main>
    <footer><a href="#home" className="brand" aria-label="Tekoto home"><strong>Tek</strong><span>oto</span></a><p>Removable modular camper interiors. Van not supplied or converted.</p><CatalogueInvite /><a href="mailto:info@tekoto.com">info@tekoto.com</a><a href="/my-tekoto">My Tekoto</a><a href="#terms">Queue, payments &amp; your rights</a><a href="/cancellation">Cancellation form</a><a href="/privacy">Privacy notice</a><button type="button" className="cookie-settings" data-cookie-settings>Cookie settings</button><a href="/admin">Owner admin</a></footer>
    <div id="toast" role="status" aria-live="polite"></div>
    <ClientLoader />
    <SupportChat />
  </>;
}
