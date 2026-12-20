// Only tekoto.com is listed in search engines; test and preview hosts stay out.
export function GET(request:Request){
 const live=['tekoto.com','www.tekoto.com'].includes(new URL(request.url).hostname);
 const body=live?'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /my-tekoto\nDisallow: /mcp\nSitemap: https://tekoto.com/sitemap.xml\n':'User-agent: *\nDisallow: /\n';
 return new Response(body,{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=3600'}});
}
