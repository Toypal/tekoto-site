const pages=['/','/van-fit','/returns','/cancellation','/privacy','/queue-terms','/order-agreement'];
export function GET(){
 const body='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+pages.map(p=>' <url><loc>https://tekoto.com'+p+'</loc></url>').join('\n')+'\n</urlset>\n';
 return new Response(body,{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=3600'}});
}
