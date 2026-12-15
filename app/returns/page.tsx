import type { Metadata } from "next";
import ReturnsTerms from "../../components/returns-terms";
import "../my-tekoto/portal.css";

export const metadata: Metadata = { title: "Cancellation, returns and refunds · Tekoto" };
export default function ReturnsPage() {
  return <main className="portal-page"><header className="portal-header"><a className="portal-brand" href="/">Tekoto</a><a href="/my-tekoto?section=returns">My Tekoto · Returns &amp; cancellation</a></header><article className="portal-record"><h1>Cancellation, returns and refunds</h1><ReturnsTerms/></article></main>;
}
