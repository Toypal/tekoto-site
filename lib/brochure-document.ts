import pdf from './brochure-pdf.txt?raw';
import document from './brochure-document.json';
export function brochureResponse(inline=false){
 return new Response(Uint8Array.from(atob(pdf),c=>c.charCodeAt(0)),{headers:{'Content-Type':'application/pdf','Content-Disposition':(inline?'inline':'attachment')+'; filename="Tekoto-Brochure.pdf"','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','X-Tekoto-Brochure-Version':document.version,'X-Tekoto-Brochure-SHA256':document.sha256}});
}
