import { db } from "../../../lib/checkout";
import { requestCatalogue } from "../../../lib/catalogue";
import { sendDocumentMail } from "../../../lib/document-mail";

export async function POST(request: Request) {
  return requestCatalogue(request, db, sendDocumentMail);
}
